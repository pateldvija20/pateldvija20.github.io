/**
 * The pen, for the page: names written by PenGPT's handwriting model (https://github.com/greydanus/pengpt, Apache-2.0,
 * Copyright 2026 Sam Greydanus), running in a Web Worker.
 *
 *  - `warmPen()`   start fetching and parsing the model (kept in Cache Storage after the first visit).
 *  - `writeName()` the strokes for a name: arrays of { x, y } in the model's units, y down, baseline at 0.
 *  - `penInk()`    what the cup asks every frame: ready strokes, or "pending" / "failed" (the cup then holds, or uses the font).
 *  - `penReady()`  a promise for "the strokes are ready" (false: failed, timed out, or the name can't be written by the pen).
 */

import { PEN_WRITER } from "./penConfig.ts";
import { canWrite, type Stroke } from "./penStrokes.ts";

export type { Stroke };

/** Past this, the cup falls back to the font. */
export const PEN_TIMEOUT_MS = 8000;

export type PenInk = { state: "pending" } | { state: "failed" } | { state: "ready"; strokes: Stroke[] };

type Entry = { ink: PenInk; promise: Promise<Stroke[]> };

/** Timings for the last model load and the last write, for tuning. */
export const penStats: { download?: number; parse?: number; cached?: boolean; fast?: boolean; generate?: number; lastWriteMs?: number } = {};
if (import.meta.env?.DEV) (globalThis as { __penStats?: typeof penStats }).__penStats = penStats;

let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
let version = 0;
const waiting = new Map<number, { ok: (s: Stroke[]) => void; fail: (e: Error) => void }>();
const entries = new Map<string, Entry>();

const modelUrl = () => new URL(`${import.meta.env?.BASE_URL ?? "/"}pen/hand.npz`, globalThis.location?.href ?? "http://localhost/").href;

function fail(message: string) {
  for (const w of waiting.values()) w.fail(new Error(message));
  waiting.clear();
}

function pen(): Worker | null {
  if (worker || workerFailed) return worker;
  try {
    worker = new Worker(new URL("./penWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: m }) => {
      if (m.type === "ready") {
        Object.assign(penStats, { download: m.download, parse: m.parse, cached: m.cached, fast: m.fast });
      } else if (m.type === "strokes") {
        penStats.generate = m.ms;
        waiting.get(m.id)?.ok(m.strokes);
        waiting.delete(m.id);
      } else if (m.type === "error") {
        if (m.id !== undefined) {
          waiting.get(m.id)?.fail(new Error(m.message));
          waiting.delete(m.id);
        }
      }
    };
    worker.onerror = (e) => {
      workerFailed = true;
      worker = null;
      fail(e.message || "the pen worker could not start");
    };
  } catch {
    workerFailed = true;
    worker = null;
  }
  return worker;
}

/** Starts loading the model so the first name is quick. Safe to call any number of times. */
export function warmPen(): void {
  pen()?.postMessage({ type: "load", url: modelUrl() });
}

/** Strokes for `text` in the fixed hand. Rejects after PEN_TIMEOUT_MS, if the model can't load, or for text the pen can't write. */
export function writeName(text: string): Promise<Stroke[]> {
  const t = text.trim();
  if (!canWrite(t)) return Promise.reject(new Error("the pen can't write that"));
  const w = pen();
  if (!w) return Promise.reject(new Error("no worker"));
  return new Promise<Stroke[]>((ok, bad) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      waiting.delete(id);
      bad(new Error("the pen took too long"));
    }, PEN_TIMEOUT_MS);
    waiting.set(id, {
      ok: (s) => (clearTimeout(timer), s.length ? ok(s) : bad(new Error("the pen wrote nothing"))),
      fail: (e) => (clearTimeout(timer), bad(e)),
    });
    w.postMessage({ type: "write", id, text: t, writer: PEN_WRITER, url: modelUrl() });
  });
}

function entry(name: string): Entry {
  const key = name.trim();
  let e = entries.get(key);
  if (e) return e;
  const made: Entry = { ink: { state: "pending" }, promise: Promise.resolve([]) };
  if (!canWrite(key)) made.ink = { state: "failed" };
  made.promise = (made.ink.state === "failed" ? Promise.reject(new Error("unsupported")) : writeName(key)).then(
    (strokes) => {
      made.ink = { state: "ready", strokes };
      version++;
      return strokes;
    },
    (err) => {
      made.ink = { state: "failed" };
      version++;
      throw err;
    },
  );
  made.promise.catch(() => {});
  entries.set(key, made);
  e = made;
  return e;
}

/** The current state of the pen's strokes for `name`; the first call for a name starts writing it. */
export function penInk(name: string): PenInk {
  return entry(name).ink;
}

/** Resolves true when the strokes for `name` are ready, false if the cup should use the font instead. */
export function penReady(name: string): Promise<boolean> {
  return entry(name).promise.then(
    () => true,
    () => false,
  );
}

/** Bumps whenever a name's strokes arrive or fail, so the cup knows to repaint. */
export function penVersion(): number {
  return version;
}
