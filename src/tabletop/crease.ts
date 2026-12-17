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

/**
 * The open spread's light across both pages (Dvija, 16 Dec): the gutter's shade falling into the spine, a faint highlight just outside it
 * where the page curves up, and a soft sheen a little further out, as the bending leaf shows. One profile for the 3D book's gutter plane,
 * the turning leaf (its flat moments) and the HTML spreads' overlay (views/Crease.tsx), so the light never changes when one hands over to another.
 */
export const SHEEN = {
  /** Where the sheen peaks and how wide it is, in page widths from the spine. */
  at: 0.2,
  width: 0.16,
  /** Its strength on light and on dark paper. */
  light: 0.05,
  dark: 0.06,
};

export type GutterParts = {
  /** The shade's alpha and colour (0..255). */
  aS: number;
  ink: readonly [number, number, number];
  /** The highlight's alpha (the near highlight and the sheen together) and colour. */
  aH: number;
  hi: readonly [number, number, number];
};

/** The light at `x` page widths from the spine (either side), on light or dark paper. */
export function gutterParts(x: number, dark: boolean): GutterParts {
  const ax = Math.abs(x);
  const dd = (ax * PAGE_W) / CREASE_REACH; // in gutter reaches
  const peak = dark ? 0.15 : CREASE.peak;
  const k = Math.max(0, 1 - dd);
  const sm = k * k * (3 - 2 * k);
  const aS = peak * sm * sm;
  const aNear = (dark ? 0.05 : 0.035) * Math.exp(-(((dd - 1.4) / 0.3) ** 2));
  const aSheen = (dark ? SHEEN.dark : SHEEN.light) * Math.exp(-(((ax - SHEEN.at) / SHEEN.width) ** 2));
  return {
    aS,
    ink: dark ? [4, 3, 2] : [58, 44, 32],
    aH: 1 - (1 - aNear) * (1 - aSheen),
    hi: dark ? [186, 140, 102] : [255, 250, 240],
  };
}

/** The two parts as one colour over the page (straight alpha, 0..255 channels). */
export function gutterRGBA(x: number, dark: boolean): [number, number, number, number] {
  const p = gutterParts(x, dark);
  const a = 1 - (1 - p.aS) * (1 - p.aH);
  if (a <= 0) return [p.ink[0], p.ink[1], p.ink[2], 0];
  const c = (q: 0 | 1 | 2) => (p.ink[q] * p.aS * (1 - p.aH) + p.hi[q] * p.aH) / a;
  return [c(0), c(1), c(2), a];
}

/** The light across the whole spread (left page edge to right page edge) as a CSS gradient: dense stops by the spine, sparse further out. */
export function gutterGradient(leftDark: boolean, rightDark: boolean): string {
  const xs: number[] = [];
  for (let x = -1; x < -0.14; x += 0.02) xs.push(x);
  for (let x = -0.14; x <= 0.14 + 1e-9; x += 0.004) xs.push(x);
  for (let x = 0.16; x <= 1 + 1e-9; x += 0.02) xs.push(x);
  const stops = xs.map((x) => {
    const [r, g, b, a] = gutterRGBA(x, x < 0 ? leftDark : rightDark);
    return `rgba(${r.toFixed(0)}, ${g.toFixed(0)}, ${b.toFixed(0)}, ${a.toFixed(4)}) ${(((x + 1) / 2) * 100).toFixed(2)}%`;
  });
  return `linear-gradient(to right, ${stops.join(", ")})`;
}
