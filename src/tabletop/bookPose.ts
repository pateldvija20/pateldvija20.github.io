/** Where the Work book and cup lie on the desk. Pure: no React, no three. */
import { DP_PER_UNIT, READ_CENTRE, READ_SCALE, isPhoneWidth, readCentre, type Frame } from "./deskSpace.ts";

export { READ_CENTRE, READ_SCALE };

/**
 * The book's centre in desk px, its tilt in degrees (clockwise on screen; negative leans the top to
 * the left, as in sketch 01), and how much its thickness is squeezed (width and height are unchanged).
 * Traced from sketch 01: book corners (718,428) (1210,330) (1330,940) (840,1045) in sketch px.
 */
export const BOOK_POSE = { x: 775, y: 490, rotDeg: -11, thicknessScale: 0.55 };

/** The work book's size in scene units (work.tsx meta). */
export const BOOK_SIZE = { w: 0.92, h: 1.14, depth: 0.19 };

/** The board (cover) thickness in scene units (work.tsx `B`). */
export const BOOK_BOARD = 0.014;

/**
 * Opening the book slides it along its own width by this much (the spine goes from the closed book's left edge to the
 * book's centre point), so the spread, two pages wide, is centred on BOOK_POSE and stays inside the desk.
 */
export const OPEN_SLIDE = BOOK_SIZE.w / 2 - BOOK_BOARD / 2;

/**
 * The cup: its foot's desk px, and how much it is scaled up so its orange ring is the size of the
 * sketch's circle (the sleeve is about 0.27 units across at 1x). The lid is always on. `lidAngleDeg` turns the cup about its
 * axis on the desk (where the sip spout points); in the chat the cup is turned to face the viewer instead.
 */
export const CUP_POSE = { x: 1262, y: 700, scale: 1.5, lidAngleDeg: 135, tiltDeg: 11 };

/** Desk px to world: desk (x, y) is world (x / DP_PER_UNIT, 0, y / DP_PER_UNIT). */
export function deskToWorld(x: number, y: number): { x: number; y: number; z: number } {
  return { x: x / DP_PER_UNIT, y: 0, z: y / DP_PER_UNIT };
}

/** The colour of the open pages: the cool-tone white of revision 2 point 8 (never pure white). */
export const PAGE_COLOR = "#FDFEFF";

/**
 * The open book's page area, one page, in scene units (the printed pages are 0.913 x 1.136; this sits a little inside
 * them). The HTML spread is two of these side by side, centred on OPEN_POSE where the spine lies once the book is open.
 */
export const SPREAD_PAGE = { w: 0.86, h: 1.08 };

/**
 * The HTML spread's design size in desk px at scale 1 (two pages wide). The views lay their content out at this size; the
 * open book is shown READ_SCALE times larger, which TabletopApp gives the views through `readFrame` (so spreadRect needs no change).
 */
export function spreadDesk(): { w: number; h: number } {
  return { w: 2 * SPREAD_PAGE.w * DP_PER_UNIT, h: SPREAD_PAGE.h * DP_PER_UNIT };
}

/* ---------- Poses: where the book is, by view (revision 2, point 3) ---------- */

export type BookPoseState = { x: number; y: number; rotDeg: number; scale: number };

/** On the desk: the sketch's tilt, unscaled. */
export const REST_POSE: BookPoseState = { x: BOOK_POSE.x, y: BOOK_POSE.y, rotDeg: BOOK_POSE.rotDeg, scale: 1 };
/** Brought up and waiting: straight, centred, larger. */
export const WAIT_POSE: BookPoseState = { x: READ_CENTRE.x, y: READ_CENTRE.y, rotDeg: 0, scale: READ_SCALE };
/** Open: straight, centred on the spine, the same size as waiting (so opening is only the cover swinging). */
export const OPEN_POSE: BookPoseState = { x: READ_CENTRE.x, y: READ_CENTRE.y, rotDeg: 0, scale: READ_SCALE };

/**
 * Where a book brought forward is, for one window: its centre in desk px and how large the OPEN book is. Off phones it is
 * READ_CENTRE and READ_SCALE exactly (so the poses below are the very constants above); on a phone the centre is the middle of the
 * visible window and the open book is scaled down until its two pages fit the window's width (the PhoneSheet slides up over it, so
 * this only matters for the moment before the sheet arrives and so the book never sits half off the screen behind it).
 */
export type ReadPlace = { x: number; y: number; openScale: number; waitScale: number; phone: boolean };

/** How much of a phone's width the open book's two pages (the covers included) may fill. */
export const PHONE_OPEN_FILL = 0.94;
/** The same for the waiting book. */
export const PHONE_WAIT_FILL = 0.96;

export const DESK_PLACE: ReadPlace = { x: READ_CENTRE.x, y: READ_CENTRE.y, openScale: READ_SCALE, waitScale: READ_SCALE, phone: false };

export function readPlace(f: Frame, vw: number, vh: number): ReadPlace {
  if (!isPhoneWidth(vw, vh)) return DESK_PLACE;
  const c = readCentre(f, vw, vh);
  // Open, the two pages fit the width; waiting, the book stays inside the window, centred.
  const fit = (PHONE_OPEN_FILL * vw) / (2 * BOOK_SIZE.w * DP_PER_UNIT * f.scale);
  const waitFit = (PHONE_WAIT_FILL * vw) / (BOOK_SIZE.w * DP_PER_UNIT * f.scale);
  return { x: c.x, y: c.y, openScale: Math.min(READ_SCALE, fit), waitScale: Math.min(READ_SCALE, waitFit), phone: true };
}

/** The waiting pose for a place: WAIT_POSE itself off phones; on a phone it is centred on the visible window (same size, straight). */
export function waitPoseFor(place: ReadPlace = DESK_PLACE): BookPoseState {
  return place === DESK_PLACE ? WAIT_POSE : { x: place.x, y: place.y, rotDeg: 0, scale: place.waitScale };
}

/** The open pose for a place: OPEN_POSE itself off phones; on a phone centred on the visible window and fitted to its width. */
export function openPoseFor(place: ReadPlace = DESK_PLACE): BookPoseState {
  return place === DESK_PLACE ? OPEN_POSE : { x: place.x, y: place.y, rotDeg: 0, scale: place.openScale };
}

/** The pose a view puts the book in (before any case-study follow). */
export function poseForView(kind: string, place: ReadPlace = DESK_PLACE): BookPoseState {
  switch (kind) {
    case "focus":
      return waitPoseFor(place);
    case "book":
    case "case":
    case "canvas":
      return openPoseFor(place);
    default:
      return REST_POSE;
  }
}

/** The tilt of the small book in the case study's hero slot: straight, as on the shelf (degrees, clockwise on screen). */
export const HERO_TILT_DEG = 0;
/** How much of the hero slot the shrunk, tilted book may fill. */
export const HERO_FILL = 0.72;

/**
 * The pose that fits the open book (both pages and the covers, straight) into a rectangle in desk px. Used for the case
 * study's hero slot, which the page measures as it lays out and scrolls.
 */
export function heroPose(r: { x: number; y: number; w: number; h: number }): BookPoseState {
  const W = 2 * BOOK_SIZE.w * DP_PER_UNIT;
  const H = BOOK_SIZE.h * DP_PER_UNIT;
  const a = (Math.abs(HERO_TILT_DEG) * Math.PI) / 180;
  const bw = W * Math.cos(a) + H * Math.sin(a);
  const bh = W * Math.sin(a) + H * Math.cos(a);
  const scale = Math.max(0.01, HERO_FILL * Math.min(r.w / bw, r.h / bh));
  return { x: r.x + r.w / 2, y: r.y + r.h / 2, rotDeg: HERO_TILT_DEG, scale };
}

/** Blends two poses (m = 0 is `a`, 1 is `b`). */
export function mixPose(a: BookPoseState, b: BookPoseState, m: number): BookPoseState {
  return { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, rotDeg: a.rotDeg + (b.rotDeg - a.rotDeg) * m, scale: a.scale + (b.scale - a.scale) * m };
}

/**
 * The frame the spread views (Work, Playground, About) are given: the desk frame grown by READ_SCALE about the desk's centre.
 * Then `spreadRect(readFrame(f), OPEN_POSE, d.w, d.h)` is exactly the open book's pages, and the view's own `scale(frame.scale)`
 * grows its content with them. The centre stays where it was in the window.
 */
export function readFrame(f: Frame, centre: { x: number; y: number } = READ_CENTRE): Frame {
  const k = READ_SCALE;
  return { scale: f.scale * k, ox: f.ox + centre.x * f.scale * (1 - k), oy: f.oy + centre.y * f.scale * (1 - k) };
}
