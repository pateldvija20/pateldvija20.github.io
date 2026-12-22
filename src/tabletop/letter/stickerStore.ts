/**
 * The stickers that burst out of the open letter and stay on the desk (Dvija, 21 Dec): a random handful each time the letter is pulled
 * out, piling up, kept in the browser across visits, and free to peel off and move. Positions are desk px (1500 x 1000), so they stay put
 * on the desk at any window size. Pure: no React.
 */
import manifest from "./stickerManifest.json";
import type { IconKey } from "../playground/items/icons/art.ts";
import type { StickerKey, StickerStyle } from "../playground/items/stickers/art.ts";

/** One kind of sticker: a die-cut picture, a Stickers-piece sticker, or an Icons-piece icon on its tile. `w` is its width on the desk in desk px. */
export type Kind =
  | { id: string; t: "img"; src: string; aspect: number }
  | { id: string; t: "st"; k: StickerKey; s: StickerStyle }
  | { id: string; t: "ic"; k: IconKey };

// Only Dvija's own illustrations, the ones she picked from the sheet (21 Dec: 1–7, 29, 36, 41, 45, 54, 15–18, 22, 39, 48, 49, 55). The
// line doodles are filled in the portfolio palette (scripts/letter-sticker-fill.py); the coloured ones keep their colours.
const KEEP = [
  "cocktail-pink", "coupe-lime", "desk-todo", "laptop-fire", "margarita", "martini", "hurricane", "cosmopolitan",
  "doodle-12", "doodle-19", "doodle-24", "doodle-28",
  "tile-8", "apple-worms", "landscape", "doodle-1", "doodle-5", "doodle-22", "toggle-night", "toggle-day", "tile-bloom",
];
/** The ones that also sit in the letter, the text wrapping round them (Dvija, 21 Dec: 15–18, 22, 39, 41, 48, 49, 55). */
export const IN_LETTER = ["doodle-19", "doodle-5", "tile-bloom", "desk-todo", "landscape", "doodle-12", "doodle-1", "tile-8"];

export const KINDS: Kind[] = (manifest as { name: string; src: string; w: number; h: number }[])
  .filter((m) => KEEP.length === 0 || KEEP.includes(m.name))
  .map((m): Kind => ({ id: `d-${m.name}`, t: "img", src: m.src, aspect: m.h / m.w }));
const BY_ID = new Map(KINDS.map((k) => [k.id, k]));
export const kindOf = (id: string) => BY_ID.get(id);

/** A sticker on the desk: its kind, centre (desk px), turn (deg), width (desk px), and when it landed (for the order they pile up in). */
export type Stuck = { uid: string; kind: string; x: number; y: number; r: number; w: number; z: number };

const KEY = "letter-stickers-v1";
/** The most kept on the desk; the oldest come off first, so the desk never fills right up. */
const MAX = 72;
/** A handful per opening. */
export const BURST = 5;

let stuck: Stuck[] = load();
const subs = new Set<() => void>();

function load(): Stuck[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Stuck[]) : [];
    return Array.isArray(list) ? list.filter((s) => s && BY_ID.has(s.kind)) : [];
  } catch {
    return [];
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(stuck));
  } catch {
    /* full or private: they stay for this visit */
  }
}
function emit() {
  for (const f of subs) f();
}

export const stickers = () => stuck;
export function subscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

// The desk shows no stickers until the letter's first burst of the visit (Dvija, 21 Dec: "it should only come when the letter is open");
// then the saved pile comes back with the new handful.
let revealed = false;
export const stickersRevealed = () => revealed;
export function revealStickers() {
  if (revealed) return;
  revealed = true;
  emit();
}

const topZ = () => stuck.reduce((m, s) => Math.max(m, s.z), 0);

/** Sticks new stickers on the desk (when each lands from the burst). */
export function add(list: Stuck[]) {
  let z = topZ();
  stuck = [...stuck, ...list.map((s) => ({ ...s, z: ++z }))];
  if (stuck.length > MAX) stuck = stuck.slice(stuck.length - MAX);
  save();
  emit();
}

/** A sticker peeled up and put down somewhere else: it goes on top. */
export function move(uid: string, x: number, y: number, r?: number) {
  const z = topZ() + 1;
  stuck = stuck.map((s) => (s.uid === uid ? { ...s, x, y, r: r ?? s.r, z } : s));
  save();
  emit();
}

/**
 * A fresh random handful, never two of a kind in one burst. All about the same size whatever their shape (Dvija, 21 Dec: "similar and
 * smaller"): each covers about the same area, a square of SIDE desk px, give or take a little.
 */
export const SIDE = 64;
export const widthFor = (aspect: number, side = SIDE) => side / Math.sqrt(aspect);
export function pick(n = BURST): { kind: Kind; w: number; r: number }[] {
  const pool = KINDS.slice();
  const out: { kind: Kind; w: number; r: number }[] = [];
  for (let i = 0; i < n && pool.length; i++) {
    const kind = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const aspect = kind.t === "img" ? kind.aspect : 1;
    out.push({ kind, w: widthFor(aspect, SIDE * (0.92 + Math.random() * 0.16)), r: (Math.random() - 0.5) * 40 });
  }
  return out;
}

export const newUid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
