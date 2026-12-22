import { PAGE_W } from "./editorialContent.ts";

/**
 * The gutter's shade on each page, one description for the HTML (a CSS gradient) and the page-turn canvas. Warm, never neutral grey: the
 * dark page is shaded with its own near-black, the light page with a warm brown. It is narrow (about 4% of a page's width) with an eased
 * (smoothstep) falloff, so it has no visible edge, and a very faint highlight sits just outside it, on the paper's flat.
 */

const smooth = (t: number) => t * t * (3 - 2 * t);

type Side = { rgb: string; peak: number; hi: string; hiPeak: number };
const SIDES: Record<0 | 1, Side> = {
  0: { rgb: "11,8,6", peak: 0.15, hi: "246,240,232", hiPeak: 0.03 },
  1: { rgb: "60,45,35", peak: 0.1, hi: "250,246,240", hiPeak: 0.06 },
};

/** The shade reaches this far from the spine, in frame px. */
export const SHADE_REACH = PAGE_W * 0.04;
/** The highlight's band, outside it. */
export const HI_REACH = PAGE_W * 0.025;
/** The band the gradient covers, from the page's flat to the spine. */
export const SHADE_W = SHADE_REACH + HI_REACH;

const STEPS = 8;

/** Stops across the band `SHADE_W` wide, laid out left to right in the page's own coordinates. `side` 0 left page (spine at the band's right end), 1 right page (spine at its left end). */
export function shadeStops(side: 0 | 1): { at: number; color: string }[] {
  const s = SIDES[side];
  // Walk from the spine outwards: u = 0 at the spine.
  const out: { d: number; a: number; rgb: string }[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    out.push({ d: t * SHADE_REACH, a: s.peak * smooth(1 - t), rgb: s.rgb });
  }
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    out.push({ d: SHADE_REACH + t * HI_REACH, a: s.hiPeak * Math.sin(Math.PI * t) ** 2, rgb: s.hi });
  }
  const stops = out.map((p) => ({ at: p.d / SHADE_W, color: `rgba(${p.rgb},${p.a.toFixed(4)})` }));
  // `at` is the distance from the spine; on the left page the band runs toward it, so flip.
  return side === 0 ? stops.map((p) => ({ at: 1 - p.at, color: p.color })).reverse() : stops;
}

/** The CSS gradient for a page's band. */
export const shadeCss = (side: 0 | 1) => `linear-gradient(to right, ${shadeStops(side).map((p) => `${p.color} ${(p.at * 100).toFixed(2)}%`).join(", ")})`;
