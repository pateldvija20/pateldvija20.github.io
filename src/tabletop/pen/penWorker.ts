/**
 * Web Worker: loads PenGPT's hand model and writes names, so the page never stalls.
 * Messages in:  { type: "load", url } | { type: "write", id, text }
 * Messages out: { type: "ready", download, parse, cached } | { type: "strokes", id, strokes, ms } | { type: "error", id?, message }
 *
 * The model is PenGPT's hand.npz, https://github.com/greydanus/pengpt (Apache-2.0, Copyright 2026 Sam Greydanus).
 */

import { Pen, writeStrokes } from "./penCore.ts";
import { PEN_WRITER, PEN_SEED, PEN_TEMPERATURE } from "./penConfig.ts";

const CACHE = "pengpt-hand-v1";
let loading: Promise<Pen> | null = null;
let modelUrl = "";

/** A real .npz is a zip: it starts "PK". A dev server answering a missing file with the site's HTML must never be taken for it. */
const isZip = (b: ArrayBuffer) => b.byteLength > 4 && new Uint8Array(b, 0, 2).every((v, i) => v === [0x50, 0x4b][i]);

/** The model's bytes: from Cache Storage when kept there (as the original page does), otherwise fetched and kept. */
async function modelBytes(url: string): Promise<{ buffer: ArrayBuffer; cached: boolean }> {
  const store = typeof caches !== "undefined" ? await caches.open(CACHE).catch(() => null) : null;
  const hit = store && (await store.match(url));
  if (hit) {
    const buffer = await hit.arrayBuffer();
    if (isZip(buffer)) return { buffer, cached: true };
    await store!.delete(url); // a bad copy (e.g. an HTML page) kept earlier: drop it and fetch again
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`hand model is not there (${res.status})`);
  const buffer = await res.arrayBuffer();
  if (!isZip(buffer)) throw new Error("hand model is not there (got a page, not the model)");
  if (store) store.put(url, new Response(buffer.slice(0), { headers: { "Content-Type": "application/octet-stream" } })).catch(() => {});
  return { buffer, cached: false };
}

function load(url: string): Promise<Pen> {
  modelUrl = modelUrl || url;
  loading =
    loading ||
    (async () => {
      const t0 = performance.now();
      const { buffer, cached } = await modelBytes(modelUrl);
      const t1 = performance.now();
      const pen = await Pen.load(buffer);
      const t2 = performance.now();
      postMessage({ type: "ready", download: t1 - t0, parse: t2 - t1, cached, fast: pen.fast });
      return pen;
    })();
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

self.onmessage = async ({ data: m }: MessageEvent) => {
  try {
    if (m.type === "load") {
      await load(m.url);
    } else if (m.type === "write") {
      const pen = await load(m.url || modelUrl);
      const t0 = performance.now();
      const strokes = writeStrokes(pen, m.text, PEN_WRITER, PEN_TEMPERATURE, PEN_SEED);
      postMessage({ type: "strokes", id: m.id, strokes, ms: performance.now() - t0 });
    }
  } catch (e) {
    postMessage({ type: "error", id: m.id, message: e instanceof Error ? e.message : String(e) });
  }
};
