/**
 * Which arrangement of the desk a window gets, and where each object lies in the tablet one. Pure numbers plus a tiny store.
 *
 * "desk": the Figma mockup's landscape desk (figmaLayout.ts), contain-fitted; phones (under 700 px) are a cover-fitted crop of it.
 * "tablet": tablet portrait (Dvija, 18 Dec, Figma 334:3579 light / 343:3118 dark): a window taller than it is wide (upright phones too,
 * for now). The same objects at the same sizes relative to one another, rearranged into one column: the clock phone lying on its side top
 * left, the cup top right, the book below with the résumé tucked behind its left edge, the pill nav under them.
 *
 * The tablet arrangement lives in its own portrait design space, TABLET_FRAME (desk px, the same unit as the desk's), which is
 * contain-fitted to the window. At a 768 x 1024 iPad it is drawn at 0.8 of its desk px, so every object is 0.8 x its desk size there.
 */
import { useSyncExternalStore } from "react";

export type DeskLayout = "desk" | "tablet";

/**
 * Tablet portrait: any window taller than it is wide. Upright phones get it too for now (Dvija, 18 Dec: until her mobile design comes,
 * so narrowing the window never jumps back to the cropped desk); a phone held sideways keeps the phone crop of the desk.
 * Never true for a zero, negative or NaN size.
 */
export function isTabletPortrait(vw: number, vh: number): boolean {
  return Number.isFinite(vw) && Number.isFinite(vh) && vw > 0 && vh > vw;
}

export function layoutFor(vw: number, vh: number): DeskLayout {
  return isTabletPortrait(vw, vh) ? "tablet" : "desk";
}

/** The tablet's design space in desk px: a 768 x 1024 window at 0.8. */
export const TABLET_FRAME = { w: 960, h: 1280 };

/*
 * Tablet places, desk px inside TABLET_FRAME. Sizes are the desk's own (book 606 x 751, résumé 611 x 791, clock 598 x 278 lying down,
 * coaster 229 across), so every object keeps its size against the others. Margins: 35 at the sides, 50 at the top, ~47 between rows,
 * and the bottom row stops above the pill nav (16 + 49 window px from the bottom at 0.8 is 81 desk px, plus a gap).
 */
/*
 * Lightly scattered (Dvija, 18 Dec: "too rigid", the lighter of two options): small tilts of 2 to 4 degrees and small nudges off a straight
 * column, so it reads like objects set down on a desk, like the desktop, but tidy.
 */
/** The clock phone, lying on its side (its long edge across), numbers upright: its centre, `w` its short edge (as StandbyPhone ON_DESK), its turn. */
export const TABLET_CLOCK = { x: 330, y: 192, w: 278, rot: -3 };
/** The coaster's centre, a touch higher and further out than the clock's. The cup's axis sits off it as on the desk (bookPose.ts COASTER shift). */
export const TABLET_COASTER = { x: 816, y: 178 };
/** The book's centre and turn: tilted a little right, as on the desk, and a little lower. */
export const TABLET_BOOK = { x: 612, y: 762, rotDeg: 3 };
/** The résumé's centre and turn: tilted a little left, as on the desk, peeking out from under the book's left edge. */
export const TABLET_RESUME = { x: 362, y: 740, rot: -4 };

/* ---------- The store: which layout the window has now (updated on resize; React reads it through useDeskLayout) ---------- */

let current: DeskLayout = typeof window !== "undefined" ? layoutFor(window.innerWidth, window.innerHeight) : "desk";
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("resize", () => {
    const next = layoutFor(window.innerWidth, window.innerHeight);
    if (next === current) return;
    current = next;
    listeners.forEach((l) => l());
  });
}

/** The layout now, for code that runs every frame (the 3D scene). */
export function deskLayout(): DeskLayout {
  return current;
}

export function subscribeDeskLayout(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The layout now, as React state: re-renders when the window crosses into or out of tablet portrait. */
export function useDeskLayout(): DeskLayout {
  return useSyncExternalStore(subscribeDeskLayout, deskLayout, () => "desk");
}
