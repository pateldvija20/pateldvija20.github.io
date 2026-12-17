import { BOOK_SIZE, BOOK_BOARD } from "./bookPose.ts";
import { DP_PER_UNIT } from "./deskSpace.ts";

/**
 * The centre crease (gutter) of the open book: soft shading on both pages falling into the spine, and a fine fold line on it. One
 * definition, used by the 3D pages (scene/OpenBook.tsx: a gradient plane, and the turning leaf's shade near its spine edge) and by the
 * HTML overlay that lies over the Work index's opaque paper (views/Crease.tsx), so the two are the same size and darkness and meet within a pixel.
 * A warm brown at low alpha, eased with smoothstep: never pure black or neutral grey.
 */

/** One printed page's width in scene units (the open book's page plane in OpenBook: the cover width less half a board). */
export const PAGE_W = BOOK_SIZE.w - BOOK_BOARD / 2;
/** One printed page's height in scene units (OpenBook's pageH). */
export const PAGE_H = BOOK_SIZE.h - 0.004;

export const CREASE = {
  /** How far the shading reaches from the spine on each page, as a share of the page width (the brief: 3 to 5 %). */
  span: 0.04,
  /** Darkness at the spine itself (the brief: a few % to about 12 %). Only one layer shows at a time (the HTML one only over the Work index's opaque paper), so this is the whole of it. */
  peak: 0.1,
  /** The fine fold line: its width in scene units and its darkness. */
  lineW: 0.0026,
  line: 0.05,
  /** A warm brown (the paper's own darker tone), so the shade multiplies into the paper rather than greying it. */
  ink: "58, 44, 32",
  /** The ink as 0..1 channels, for shading that multiplies per channel (the leaf's vertex colours). */
  inkRGB: [58 / 255, 44 / 255, 32 / 255] as const,
};

/** The gutter's reach on one side, in scene units. */
export const CREASE_REACH = PAGE_W * CREASE.span;

/** Darkness (0..peak) at `d` (0 at the spine, 1 at the edge of the shading). Eased so it runs out softly. */
export function creaseAlpha(d: number): number {
  const k = Math.min(1, Math.max(0, 1 - d));
  const s = k * k * (3 - 2 * k);
  return CREASE.peak * s * s;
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
