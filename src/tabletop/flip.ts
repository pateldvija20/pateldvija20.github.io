/** The page turn: what the open book's leaf is doing right now, and its shape. Pure: no React, no three. */

/** The leaf, written by the section flip (useSectionFlip) and read by the book every frame. `t` runs 0..1 over the turn. */
export const flipState = {
  on: false,
  dir: 1 as 1 | -1,
  t: 0,
  /** The project slug ("" for none) on the pages being turned away from and to; written with `on` by the section flip. */
  fromSlug: "",
  toSlug: "",
  /** performance.now() when the last turn ended (0 before any). A section's drawn pages stay a moment after, until the HTML's own fade-in has finished. */
  endedAt: 0,
};

/** How long after a turn ends the drawn section pages stay under the real HTML (its fade-in is 90 ms), ms. */
export const ART_HOLD_MS = 140;

/** How long a turn takes, ms. */
export const FLIP_MS = 900;

/**
 * The leaf's progress (the eased `t`) at which the page it is landing on takes its new content, hidden under the leaf. Seen from above
 * the bent leaf covers only part of that page until late: 54 % of its width at t = 0.6 (which showed the new page's hero beside the leaf
 * bringing it, twice over), 96 % at 0.88 (leafShape), so the swap waits until the leaf is nearly down.
 */
export const SWAP_T = 0.88;

/** The raw time fraction (0..1 of FLIP_MS) at which the power2.inOut ease the turn runs on reaches `SWAP_T`. */
export const SWAP_RAW = 1 - Math.sqrt((1 - SWAP_T) / 2);

/**
 * Which case's page each part of the open book shows while a leaf turns from the page showing `from` to the one showing `to` (project
 * slugs, "" for a page with no drawn content). Turning forward the right page is uncovered as the leaf lifts, so it shows the new
 * page from the start, and the left page is covered by the leaf as it lands, so it keeps the old until the leaf is over it. Turning
 * back is the mirror. The leaf carries the real pages: forward its front is the old right page and its back the new left page; back
 * its front is the new right page and its back the old left page.
 */
export type TurnPages = { left: string; right: string; front: string; back: string };
export function turnPages(dir: 1 | -1, t: number, from: string, to: string): TurnPages {
  const landed = t >= SWAP_T;
  if (dir > 0) return { right: to, left: landed ? to : from, front: from, back: to };
  return { left: to, right: landed ? to : from, front: to, back: from };
}

/**
 * The leaf's angle about the spine, 0 (lying on the right page) to PI (lying on the left). Turning forward it goes 0 to PI;
 * turning back it starts on the left and comes over to the right.
 */
export function leafAngle(dir: 1 | -1, t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return Math.PI * (dir > 0 ? c : 1 - c);
}

/** How far the free edge runs ahead of the spine edge, in radians at the middle of the turn (a paper leaf bends; a board does not). */
export const LEAF_CURL = 0.55;

export type LeafShape = { x: Float32Array; z: Float32Array; shade: Float32Array };

/**
 * The leaf's cross-section from the spine out: `n + 1` points (x along the page, z toward the camera) of a leaf of length `len`
 * turned to `angle`, bent so the outer edge leads. `shade` is 1 where the paper faces the camera and darker as it stands up.
 */
export function leafShape(angle: number, dir: 1 | -1, len: number, n: number, out?: LeafShape): LeafShape {
  const shape = out ?? { x: new Float32Array(n + 1), z: new Float32Array(n + 1), shade: new Float32Array(n + 1) };
  const bend = dir * LEAF_CURL * Math.sin(angle);
  const ds = len / n;
  let x = 0;
  let z = 0;
  for (let i = 0; i <= n; i++) {
    const phi = angle + bend * (i / n);
    if (i > 0) {
      const mid = angle + bend * ((i - 0.5) / n);
      x += Math.cos(mid) * ds;
      z += Math.sin(mid) * ds;
    }
    shape.x[i] = x;
    shape.z[i] = z;
    shape.shade[i] = 0.66 + 0.34 * Math.abs(Math.cos(phi));
  }
  return shape;
}
