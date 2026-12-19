/** The desk is one fixed design space, contain-fitted to the window. Pure: no React, no three. */
import { TABLET_FRAME, isTabletPortrait, type DeskLayout } from "./deskLayout.ts";
export const DESK = { w: 1500, h: 1000 };

/** One scene unit, in desk px (tunable). */
export const DP_PER_UNIT = 575;

export type Frame = { scale: number; ox: number; oy: number };

/** Contain-fit the desk into a viewport, centred. */
const safe = (n: number) => (Number.isFinite(n) ? n : 0);
export const MIN_SCALE = 0.05;

/** Under this width the desk is cover-fitted around the book and cup instead of contain-fitted whole. */
export const PHONE_MAX_W = 700;
/** Phone focus, desk px: the book (~811, 500) and the cup (~1318, 770) sit about this wide a span. */
export const PHONE_FOCUS = { x: 962, y: 560, span: 1020 };

/** Is a window this wide a phone (cover-fitted desk, the open book shown as a sheet)? Never true for a zero, negative or NaN size. */
export function isPhoneWidth(vw: number, vh: number = 1): boolean {
  return Number.isFinite(vw) && Number.isFinite(vh) && vw > 0 && vh > 0 && vw < PHONE_MAX_W;
}

export function deskFrame(vw: number, vh: number): Frame {
  return deskFrameAs(isTabletPortrait(vw, vh) ? "tablet" : "desk", vw, vh);
}

/**
 * The frame a layout would have at this window size: "tablet" fits the tablet space, "desk" the desk (cover-fitted on a phone). deskFrame
 * picks the window's own layout; the move between layouts (layoutMove.ts) also needs the one it is leaving.
 */
export function deskFrameAs(layout: DeskLayout, vw: number, vh: number): Frame {
  if (layout === "desk" && isPhoneWidth(vw, vh)) {
    // Bigger than contain, never smaller; the book and cup fill the width. The desk's top edge rides high on the screen so little empty space shows above it.
    const contain = Math.min(vw / DESK.w, vh / DESK.h);
    const scale = Math.max(contain, MIN_SCALE, vw / PHONE_FOCUS.span);
    return { scale, ox: vw / 2 - PHONE_FOCUS.x * scale, oy: vh * 0.4 - PHONE_FOCUS.y * scale };
  }
  // Tablet portrait: the tablet arrangement's own portrait space (deskLayout.ts), contain-fitted and centred, from the desk's (0, 0).
  const space = layout === "tablet" ? TABLET_FRAME : DESK;
  const fit = Math.min(vw / space.w, vh / space.h);
  // Zero, negative or NaN sizes (a hidden iframe, a mid-resize frame) must never give a zero scale: toDesk divides by it and the camera zoom would be 0.
  const scale = Number.isFinite(fit) ? Math.max(fit, MIN_SCALE) : MIN_SCALE;
  return { scale, ox: (safe(vw) - space.w * scale) / 2, oy: (safe(vh) - space.h * scale) / 2 };
}

/**
 * The desk point at the middle of a vw x vh window. It is exactly the desk's middle (750, 500) at every size except phones, where the
 * frame is shifted onto the book and cup, so the 3D camera must look at THIS point (not the desk's middle) to stay on the 2D layer.
 */
export function viewCentre(f: Frame, vw: number, vh: number): { x: number; y: number } {
  return { x: (safe(vw) / 2 - f.ox) / f.scale, y: (safe(vh) / 2 - f.oy) / f.scale };
}

/**
 * Where a book brought forward (waiting or open) is centred, in desk px: READ_CENTRE itself (the very same object) for every window of
 * 700 px or more, so tablets and desktops are untouched; on a phone, the desk point at the middle of the visible window (viewCentre),
 * because the phone's frame is shifted onto the book and cup and READ_CENTRE would land half off the left edge.
 */
export function readCentre(f: Frame, vw: number, vh: number): { x: number; y: number } {
  return isPhoneWidth(vw, vh) || isTabletPortrait(vw, vh) ? viewCentre(f, vw, vh) : READ_CENTRE;
}

export function toPx(f: Frame, x: number, y: number): { x: number; y: number } {
  return { x: f.ox + x * f.scale, y: f.oy + y * f.scale };
}

export function toDesk(f: Frame, px: number, py: number): { x: number; y: number } {
  return { x: (px - f.ox) / f.scale, y: (py - f.oy) / f.scale };
}

/** The desk's middle, in desk px: where a book brought forward waits and where the open spread's spine lies. */
export const READ_CENTRE = { x: 750, y: 500 };

/**
 * How much bigger than on the desk a book is once it has come up toward the camera, waiting or open. It is chosen so the
 * open spread (two pages and the covers) stays inside the 1500 x 1000 desk with the desk visible around it. It must stay above the closed book's
 * size on the desk (BOOK_REST_SCALE, about 1.146, from the Figma mockup) so the book never shrinks as it comes forward.
 */
// 1.34 (Dvija, 13 Dec): the open book fills the window to a thin margin, the spread with its covers just inside the desk's width.
export const READ_SCALE = 1.34;

/**
 * Where the open book's spread sits in window pixels: `openW` x `h` desk px, centred on the open book's spine (READ_CENTRE) and
 * straight. Apply as `left/top/width/height` (no rotation: `rotDeg` is always 0).
 *
 * The open book is always straight and centred (revision 2), so `pose` is kept only for the old signature and is IGNORED: every
 * spread view lands on the open pages whatever pose it passes. The views are given `readFrame(frame)` (bookPose.ts), the desk
 * frame grown by READ_SCALE about the desk's centre, so the same numbers also size their content to the larger open book.
 */
export function spreadRect(
  f: Frame,
  _pose: { x: number; y: number; rotDeg: number },
  openW: number,
  h: number,
  centre: { x: number; y: number } = READ_CENTRE,
): { left: number; top: number; width: number; height: number; rotDeg: number } {
  const c = toPx(f, centre.x, centre.y);
  const width = openW * f.scale;
  const height = h * f.scale;
  return { left: c.x - width / 2, top: c.y - height / 2, width, height, rotDeg: 0 };
}
