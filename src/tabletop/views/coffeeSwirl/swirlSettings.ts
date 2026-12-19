/*
 * Every knob the coffee swirl reads, in one live object. The swirl lab (tools/swirl-lab, its own local server) edits it; CoffeeSwirl
 * reads it each frame. The site itself always starts from DEFAULTS.
 * DEFAULTS are what ships. To keep a look found in the tuner, press "Copy settings" there and paste the values into DEFAULTS.
 */

export type SwirlMode = "dither" | "ascii" | "halftone";

export interface SwirlSettings {
  mode: SwirlMode;
  /** Colour stops from darkest to lightest; the palette is blended between them. */
  stops: string[];
  /** How many colours the blend makes. Fewer = posterised, more = smoother. */
  steps: number;
  /** Panel colour behind ASCII characters and halftone dots. */
  background: string;
  /** Size of one cell, design px. */
  cell: number;
  /** Dither: pixels per cell side. */
  sub: number;
  /** ASCII: characters from empty to full. */
  chars: string;
  /** Halftone: dot size, 1 = dots just touch at full. */
  dot: number;
  /** Contrast: the field is stretched from lo..hi to 0..1. */
  lo: number;
  hi: number;
  /** Soften band edges with a blur. */
  blur: boolean;
  /** How twisty the arms look (noise warp). */
  warp: number;
  /** Time multiplier for the drift and spin. */
  speed: number;
  /** Frames per second cap. */
  fps: number;
  /** Cursor: reach in design px. */
  radius: number;
  /** Cursor: how hard a move pushes. */
  strength: number;
  /** Cursor: how long a push glides on, 0..1 (higher glides longer). */
  glide: number;
  /** Cursor: pull back to the start, 0 = the smear stays. */
  spring: number;
  /** Cursor: furthest a spot can be dragged, design px. */
  maxDrag: number;
}

// Picked in the swirl lab (Dvija, 14 Dec): a deep espresso ramp, fast drift, wide and strong cursor push that glides and stays.
export const DEFAULTS: SwirlSettings = {
  mode: "dither",
  stops: ["#140B07", "#3A2116", "#6E4128", "#A8724B"],
  steps: 5,
  background: "#ffc88a",
  cell: 6,
  sub: 3,
  chars: " .:-=+*#%@",
  dot: 1,
  lo: 0,
  hi: 1,
  blur: true,
  warp: 0.4,
  speed: 6,
  fps: 30,
  radius: 200,
  strength: 1.43,
  glide: 0.98,
  spring: 0,
  maxDrag: 400,
};

const KEY = "swirl-tuner-v1";
const listeners = new Set<() => void>();

let persist = false;

/** The live settings. Read it, never assign to it directly: use setSwirl so the swirl and the tuner hear the change. */
export const swirl: SwirlSettings = { ...DEFAULTS, stops: [...DEFAULTS.stops] };
let version = 0;

/** Lab only: keep edits across reloads (localStorage) and start from the last saved look. */
export function persistSwirl() {
  persist = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved) setSwirl(saved);
  } catch {
    /* a bad save just means defaults */
  }
}

export function setSwirl(patch: Partial<SwirlSettings>) {
  Object.assign(swirl, patch);
  version++;
  if (persist) localStorage.setItem(KEY, JSON.stringify(swirl));
  listeners.forEach((f) => f());
}

export function resetSwirl() {
  setSwirl({ ...DEFAULTS, stops: [...DEFAULTS.stops] });
}

export function onSwirl(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function swirlVersion() {
  return version;
}

/** The palette, blended from the stops, darkest first. */
export function makePalette(stops: string[], steps: number): string[] {
  const rgb = stops.map((h) => {
    const n = parseInt(h.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  });
  if (rgb.length === 1) return Array(Math.max(1, steps)).fill(stops[0]);
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0 : (i / (steps - 1)) * (rgb.length - 1);
    const a = Math.min(rgb.length - 2, Math.floor(t));
    const f = t - a;
    const c = rgb[a].map((v, k) => Math.round(v + (rgb[a + 1][k] - v) * f));
    out.push("#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""));
  }
  return out;
}
