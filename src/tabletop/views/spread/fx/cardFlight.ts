/**
 * Bind Desk's video card rises out of the box where the grey folder stood. The grey folder (BoxArt's part 6) is a flat panel whose top edge
 * slants with the box's perspective; the card is the same panel. These are the maths for putting the card (laid out at its final rectangle)
 * onto the folder, and easing it from there to where it sits in the design.
 */

export interface Pt {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** CSS matrix(a, b, c, d, e, f). */
export type Mat = [number, number, number, number, number, number];

/** BoxArt part 6 in the box's own 1238.5 x 1163.29 frame: its left and right edges, the height of its top at the left edge, the slope of that top, and its (flat) foot. */
export const GREY_FOLDER = { left: 292.824, right: 972.879, topAtLeft: 4.80016, slope: 0.22472, bottom: 657.653 } as const;

/** The folder as a parallelogram (top-left, top-right, bottom-left) in the box frame. The real foot is flat but sits behind the front folders, so the card's shear is carried down instead. */
export function folderQuad(box: { x: number; y: number }): { tl: Pt; tr: Pt; bl: Pt } {
  const g = GREY_FOLDER;
  const dropRight = (g.right - g.left) * g.slope;
  return {
    tl: { x: box.x + g.left, y: box.y + g.topAtLeft },
    tr: { x: box.x + g.right, y: box.y + g.topAtLeft + dropRight },
    bl: { x: box.x + g.left, y: box.y + g.bottom },
  };
}

/** The matrix that takes a card laid out at `card` (page px, transform-origin 0 0) onto the parallelogram. */
export function quadMatrix(card: Rect, q: { tl: Pt; tr: Pt; bl: Pt }): Mat {
  return [(q.tr.x - q.tl.x) / card.w, (q.tr.y - q.tl.y) / card.w, (q.bl.x - q.tl.x) / card.h, (q.bl.y - q.tl.y) / card.h, q.tl.x - card.x, q.tl.y - card.y];
}

/** The card's starting matrix: on the grey folder of a box whose top-left is at `box`. */
export function folderMatrix(card: Rect, box: { x: number; y: number }): Mat {
  return quadMatrix(card, folderQuad(box));
}

export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

/** Eases the shape (a to d) by `shape` and the position (e, f) by `pos`, each 0..1, so the card can rise a little ahead of straightening. */
export function lerpMatrix(from: Mat, to: Mat, pos: number, shape: number): Mat {
  const m = (i: number, t: number) => from[i] + (to[i] - from[i]) * t;
  return [m(0, shape), m(1, shape), m(2, shape), m(3, shape), m(4, pos), m(5, pos)];
}

export function matrixCss(m: Mat): string {
  return `matrix(${m.map((v) => +v.toFixed(5)).join(",")})`;
}

/** Where a local point (u, v) of the card lands under a matrix, in page px relative to the card's own left/top. */
export function applyMatrix(m: Mat, u: number, v: number): Pt {
  return { x: m[0] * u + m[2] * v + m[4], y: m[1] * u + m[3] * v + m[5] };
}
