/** Playground layout data and pan maths. Pure: no React, no three. */

/** The open spread in desk px (two pages: bookPose.spreadDesk() is 989 x 621). Kept literal so this file stays pure. */
export const PAGE_SPREAD = { w: 989, h: 621 }
/** Keep tiles this far from the page edges and from each other. */
export const PAGE_MARGIN = 36
/** Tile height on the page, in spread px; width is height x the piece's ratio. */
export const PAGE_TILE_H = 130

export type Placed = { id: string; x: number; y: number; rot: number }

/** The handwritten "Playground" lettering on the page: centre, size and tilt (spread px). */
export const TITLE = { x: 494, y: 322, w: 430, h: 104, rot: -5 }

/**
 * Tiles on the open page: centre (x, y) in spread-local px, tilt in degrees. Deterministic, hand placed after sketch frame 4.
 * Ids are PLAYGROUND_PIECES ids; sizes come from each piece's ratio.
 */
export const SCATTER: { id: string; x: number; y: number; rot: number }[] = [
  { id: "illustration-0", x: 130, y: 125, rot: -4 },
  { id: "illustration-1", x: 640, y: 112, rot: 5 },
  { id: "notes-0", x: 110, y: 495, rot: 3 },
  { id: "experiments-1", x: 405, y: 478, rot: -6 },
  { id: "experiments-0", x: 835, y: 485, rot: 4 },
  { id: "illustration-4", x: 850, y: 235, rot: -3 },
]

/** The virtual surface the canvas pans over, in px. */
export const WORLD = { w: 4500, h: 3000 }
/** Tile height on the canvas, in px. */
export const CANVAS_TILE_H = 300

export function tileSize(ratio: number, h: number): { w: number; h: number } {
  return { w: Math.round(h * ratio), h }
}

/** Axis-aligned half extents of a w x h rectangle turned by rot degrees. */
export function rotatedHalf(
  w: number,
  h: number,
  rot: number,
): { hw: number; hh: number } {
  const a = (rot * Math.PI) / 180
  const c = Math.abs(Math.cos(a))
  const s = Math.abs(Math.sin(a))
  return { hw: (w * c + h * s) / 2, hh: (w * s + h * c) / 2 }
}

export type Box = { x: number; y: number; w: number; h: number; rot: number }

/** True when the turned boxes' bounding boxes come within `gap` of each other (a conservative overlap test). */
export function boxesClash(a: Box, b: Box, gap = 0): boolean {
  const A = rotatedHalf(a.w, a.h, a.rot)
  const B = rotatedHalf(b.w, b.h, b.rot)
  return (
    Math.abs(a.x - b.x) < A.hw + B.hw + gap &&
    Math.abs(a.y - b.y) < A.hh + B.hh + gap
  )
}

/** True when the turned box lies inside the area with `margin` to spare. */
export function boxInside(
  b: Box,
  area: { w: number; h: number },
  margin = 0,
): boolean {
  const { hw, hh } = rotatedHalf(b.w, b.h, b.rot)
  return (
    b.x - hw >= margin &&
    b.x + hw <= area.w - margin &&
    b.y - hh >= margin &&
    b.y + hh <= area.h - margin
  )
}

/**
 * Keeps a pan offset (the world point at the viewport's top-left) inside the world. When the world is smaller than the
 * viewport on an axis, that axis is centred.
 */
export function clampPan(
  pan: { x: number; y: number },
  view: { w: number; h: number },
  world: { w: number; h: number },
): { x: number; y: number } {
  const one = (p: number, v: number, w: number) =>
    w <= v ? (w - v) / 2 : Math.min(Math.max(p, 0), w - v)
  return { x: one(pan.x, view.w, world.w), y: one(pan.y, view.h, world.h) }
}

/** The pan that puts a world point at the middle of the viewport (clamped). */
export function panTo(
  point: { x: number; y: number },
  view: { w: number; h: number },
  world: { w: number; h: number },
): { x: number; y: number } {
  return clampPan(
    { x: point.x - view.w / 2, y: point.y - view.h / 2 },
    view,
    world,
  )
}

/**
 * Every piece on the canvas, one per cell of a 5-column grid over WORLD, nudged by a fixed pattern so it reads as
 * scattered. Deterministic: depends only on the pieces' order and ratios.
 */
export function canvasLayout(
  pieces: { id: string; ratio: number }[],
): (Placed & { w: number; h: number })[] {
  const cols = 5
  const rows = Math.ceil(pieces.length / cols)
  const cw = WORLD.w / cols
  const ch = WORLD.h / rows
  const jx = [0.12, -0.1, 0.06, -0.14, 0.09, -0.05, 0.13, -0.08]
  const jy = [-0.1, 0.08, -0.14, 0.06, 0.12, -0.07, 0.1, -0.12]
  const rots = [-4, 3, -2, 5, -5, 2, 4, -3]
  return pieces.map((p, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const size = tileSize(p.ratio, CANVAS_TILE_H)
    return {
      id: p.id,
      x: Math.round(cw * (col + 0.5 + jx[(i * 3) % jx.length] * 1.2)),
      y: Math.round(ch * (row + 0.5 + jy[(i * 5 + 1) % jy.length] * 1.2)),
      rot: rots[(i * 7 + 2) % rots.length],
      ...size,
    }
  })
}
