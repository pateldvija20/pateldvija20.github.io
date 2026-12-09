import { BOOK_SIZE, BOOK_BOARD } from "./bookPose.ts";
import { DP_PER_UNIT } from "./deskSpace.ts";

/**
 * The centre crease (gutter) of the open book: soft shading on both pages falling into the spine, and a fine fold line on it. One
 * definition, used by the 3D pages (scene/OpenBook.tsx: a gradient plane, and the turning leaf's shade near its spine edge) and by the
 * HTML overlay that lies over the Work index's opaque paper (views/Crease.tsx), so the two are the same size and darkness and meet within a pixel.
 * Ink (#212121) at low alpha: never pure black.
 */

/** One printed page's width in scene units (the open book's page plane in OpenBook: the cover width less half a board). */
export const PAGE_W = BOOK_SIZE.w - BOOK_BOARD / 2;
/** One printed page's height in scene units (OpenBook's pageH). */
export const PAGE_H = BOOK_SIZE.h - 0.004;

export const CREASE = {
  /** How far the shading reaches from the spine on each page, as a share of the page width (the brief: 3 to 5 %). */
  span: 0.045,
  /** Darkness at the spine itself (the brief: a few % to about 12 %). Only one layer shows at a time (the HTML one only over the Work index's opaque paper), so this is the whole of it. */
  peak: 0.07,
  /** The fine fold line: its width in scene units and its darkness. */
  lineW: 0.0026,
  line: 0.14,
  ink: "33, 33, 33", // #212121
};

/** The gutter's reach on one side, in scene units. */
export const CREASE_REACH = PAGE_W * CREASE.span;

/** Darkness (0..peak) at `d` (0 at the spine, 1 at the edge of the shading). Eased so it runs out softly. */
export function creaseAlpha(d: number): number {
  const k = Math.min(1, Math.max(0, 1 - d));
  return CREASE.peak * k * k * (0.35 + 0.65 * k);
}

/** Scene units to window px for a frame of this scale (the same factor the spread rect uses). */
export const pxPerUnit = (frameScale: number) => DP_PER_UNIT * frameScale;

/** A CSS gradient across the whole gutter (both sides), dark at the middle. */
export function creaseGradient(): string {
  const stops: string[] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 left edge .. 1 right edge
    const d = Math.abs(t - 0.5) * 2;
    stops.push(`rgba(${CREASE.ink}, ${creaseAlpha(d).toFixed(4)}) ${(t * 100).toFixed(2)}%`);
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}
