/** Where the Work book and cup lie on the desk. Pure: no React, no three. */
import { BOOK_BOX, COASTER_BOX, LID_BOX } from "./figmaLayout.ts";
import { DP_PER_UNIT, READ_CENTRE, READ_SCALE, isPhoneWidth, readCentre, toDesk, type Frame } from "./deskSpace.ts";
import { TABLET_BOOK, TABLET_COASTER, isTabletPortrait, type DeskLayout } from "./deskLayout.ts";
import { phoneSize, tabletPlace } from "./tabletPlaces.ts";

export { READ_CENTRE, READ_SCALE };

/**
 * The book's centre in desk px and its tilt in degrees (clockwise on screen), from the Figma mockup (figmaLayout.ts BOOK_BOX: its visible outline,
 * 677 x 839 mockup px, turned 4.473 degrees). `thicknessScale` is how much its thickness is squeezed (width and height are unchanged).
 */
export const BOOK_POSE = { x: BOOK_BOX.cx, y: BOOK_BOX.cy, rotDeg: BOOK_BOX.rot, thicknessScale: 0.55 };

/** The work book's size in scene units (work.tsx meta). */
export const BOOK_SIZE = { w: 0.92, h: 1.14, depth: 0.19 };

/** The board (cover) thickness in scene units (work.tsx `B`). */
/**
 * How much larger than its modelled size the closed book lies on the desk, so its outline is the mockup's 677 x 839 mockup px (about 1.146).
 * READ_SCALE (the waiting and open book) is a little more than this, so the book still grows as it comes forward.
 */
export const BOOK_REST_SCALE = BOOK_BOX.w / (BOOK_SIZE.w * DP_PER_UNIT);

export const BOOK_BOARD = 0.014;

/**
 * Opening the book slides it along its own width by this much (the spine goes from the closed book's left edge to the
 * book's centre point), so the spread, two pages wide, is centred on BOOK_POSE and stays inside the desk.
 */
export const OPEN_SLIDE = BOOK_SIZE.w / 2 - BOOK_BOARD / 2;

/** The cup lid's widest radius at scale 1, scene units (objects/Cup.tsx: the lid is 0.305 across). */
export const LID_R = 0.1525;

/**
 * The cup: where its axis stands in desk px (the lid's centre in the mockup, 214 mockup px across) and how much it is scaled so the lid is that
 * wide. The lid is always on. `lidAngleDeg` turns the cup about its axis (where the sip spout points); in the chat the cup is turned to face the
 * viewer instead. It stands straight up (`tiltDeg` 0), so from above only the lid shows and it sits over its foot.
 */
export const CUP_POSE = { x: LID_BOX.c.x, y: LID_BOX.c.y, scale: LID_BOX.d / DP_PER_UNIT / (2 * LID_R), lidAngleDeg: 127, tiltDeg: 0 };

/** The cup on the tablet portrait desk: the same size and turn, its axis off the coaster's centre by the desk's own offset. */
export const TABLET_CUP_POSE = {
  ...CUP_POSE,
  x: TABLET_COASTER.x - (COASTER_BOX.c.x - LID_BOX.c.x),
  y: TABLET_COASTER.y - (COASTER_BOX.c.y - LID_BOX.c.y),
};

const tabletCup = memo((w, h): typeof CUP_POSE => {
  const p = tabletPlace("coaster", w, h);
  // The cup's axis sits off the coaster's centre by the desk's offset, grown with the cup.
  return { ...CUP_POSE, x: p.x - (COASTER_BOX.c.x - LID_BOX.c.x) * p.k, y: p.y - (COASTER_BOX.c.y - LID_BOX.c.y) * p.k, scale: CUP_POSE.scale * p.k };
});

/** Where the cup stands in a layout (and how big it is: `scale`). */
export function cupPoseFor(layout: DeskLayout): typeof CUP_POSE {
  if (layout !== "tablet") return CUP_POSE;
  const s = win();
  return s ? tabletCup(s.w, s.h) : TABLET_CUP_POSE;
}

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

/** On the desk: the mockup's tilt and size. */
export const REST_POSE: BookPoseState = { x: BOOK_POSE.x, y: BOOK_POSE.y, rotDeg: BOOK_POSE.rotDeg, scale: BOOK_REST_SCALE };
/** On the tablet portrait desk (deskLayout.ts): the same size, straight, in its place in the column. */
export const TABLET_REST_POSE: BookPoseState = { x: TABLET_BOOK.x, y: TABLET_BOOK.y, rotDeg: TABLET_BOOK.rotDeg, scale: BOOK_REST_SCALE };

/** A window's size, or none outside a browser (tests: the plain tablet column). */
const win = () => (typeof window !== "undefined" ? { w: window.innerWidth, h: window.innerHeight } : null);

/** Remembers the last tablet pose per window size and phone size, so the same window gives the very same object (identity checks). */
function memo<T>(make: (w: number, h: number) => T) {
  let key = "";
  let last: T;
  return (w: number, h: number): T => {
    const k = `${w}x${h}:${phoneSize()}`;
    if (k !== key) {
      key = k;
      last = make(w, h);
    }
    return last;
  };
}

const tabletBook = memo((w, h): BookPoseState => {
  const p = tabletPlace("book", w, h);
  return p.k === 1 && p.x === TABLET_BOOK.x && p.y === TABLET_BOOK.y && p.rot === TABLET_BOOK.rotDeg
    ? TABLET_REST_POSE
    : { x: p.x, y: p.y, rotDeg: p.rot, scale: BOOK_REST_SCALE * p.k };
});

/**
 * Where the book lies at rest in a layout: the very REST_POSE object on the desk (so identity checks still work); in tablet portrait its
 * place in the column, gliding into the phone arrangement on narrow windows (tabletPlaces.ts).
 */
export function restPoseFor(layout: DeskLayout): BookPoseState {
  if (layout !== "tablet") return REST_POSE;
  const s = win();
  return s ? tabletBook(s.w, s.h) : TABLET_REST_POSE;
}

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
export type ReadPlace = {
  x: number;
  y: number;
  openScale: number;
  waitScale: number;
  phone: boolean;
  layout: DeskLayout;
  /** Where the OPEN book's spine is (desk px): the same as x, y, except in the iPad's right-page view. */
  openX: number;
  openY: number;
  /**
   * The iPad's right-page view (Dvija, 18 Dec): once open, the book is drawn so its right page fills the window with a margin round it and
   * the left page's edge peeks in at the left. `spreadScale` is the size it first opens at, both pages in view and centred, before it
   * glides over to the right page.
   */
  rightPage: boolean;
  spreadScale: number;
  /**
   * A phone's close-in (Dvija, 18 Dec: "the whole book shrinks and then expands towards the screen to fill up the screen"): once open and
   * its spread shown a beat, the whole book grows until its right page covers the window, its spine on the window's left edge, the left
   * page gone off to the left; the page sheet then fades in over it. Null off phones.
   */
  fill: { x: number; y: number; scale: number } | null;
};

/** How much of a phone's width the open book's two pages (the covers included) may fill. */
export const PHONE_OPEN_FILL = 0.94;
/** The same for the waiting book. */
export const PHONE_WAIT_FILL = 0.96;

export const DESK_PLACE: ReadPlace = {
  x: READ_CENTRE.x,
  y: READ_CENTRE.y,
  openScale: READ_SCALE,
  waitScale: READ_SCALE,
  phone: false,
  layout: "desk",
  openX: READ_CENTRE.x,
  openY: READ_CENTRE.y,
  rightPage: false,
  spreadScale: READ_SCALE,
  fill: null,
};

/** A place whose open book sits where it waits (everything but the iPad's right-page view). */
const centred = (p: Omit<ReadPlace, "openX" | "openY" | "rightPage" | "spreadScale" | "fill">, fill: ReadPlace["fill"] = null): ReadPlace => ({ ...p, openX: p.x, openY: p.y, rightPage: false, spreadScale: p.openScale, fill });

/** A phone's close-in pose (ReadPlace.fill): the right page just covering the window, its spine on the window's left edge (where the page's
 * text starts, as the page sheet's does), its foot running off the right. */
function phoneFill(f: Frame, vw: number, vh: number) {
  const pw = BOOK_SIZE.w * DP_PER_UNIT * f.scale;
  const ph = BOOK_SIZE.h * DP_PER_UNIT * f.scale;
  const k = Math.max(vw / pw, vh / ph) * 1.02;
  const o = toDesk(f, 0, vh / 2);
  return { x: o.x, y: o.y, scale: k };
}

/**
 * The iPad's right-page view, in window px (Dvija's screenshots, 18 Dec): the right page's left edge (the spine) a sliver in from the
 * window's left, so the left page's edge peeks in there, and a margin at the right, top and bottom.
 */
export const RIGHT_PAGE_MARGIN = { spine: 20, right: 36, top: 36, bottom: 36 };

/** Window px kept clear under the open book for the pill nav: its 16 px from the bottom, its 49 px, and a 16 px gap (Dvija, 16 Dec: no overlap). */
export const NAV_RESERVE = 81;

/**
 * How large the open (and waiting) book is on a window of 700 px or more: READ_SCALE, unless the window is too short for it to clear the
 * pill nav; then smaller, just enough for its bottom edge to stop NAV_RESERVE above the window's bottom. It stays centred on READ_CENTRE.
 */
export function readScaleFor(f: Frame, vh: number): number {
  const half = ((BOOK_SIZE.h * DP_PER_UNIT) / 2) * f.scale;
  const room = vh / 2 - NAV_RESERVE;
  if (!(half > 0) || !Number.isFinite(room)) return READ_SCALE;
  return Math.max(0.6, Math.min(READ_SCALE, room / half));
}

export function readPlace(f: Frame, vw: number, vh: number): ReadPlace {
  if (isTabletPortrait(vw, vh)) {
    // Tablet portrait: centred on the window (its frame is the tablet space, not the desk), the open book fitted to the width and kept clear of the nav.
    // An upright phone (under 700 px) is still a phone for the open book: the phone sheet slides up over it, sized as on the phone crop.
    const c = readCentre(f, vw, vh);
    const fit = (PHONE_OPEN_FILL * vw) / (2 * BOOK_SIZE.w * DP_PER_UNIT * f.scale);
    const tall = readScaleFor(f, vh);
    if (isPhoneWidth(vw, vh)) {
      const waitFit = (PHONE_WAIT_FILL * vw) / (BOOK_SIZE.w * DP_PER_UNIT * f.scale);
      return centred({ x: c.x, y: c.y, openScale: Math.min(READ_SCALE, fit), waitScale: Math.min(READ_SCALE, waitFit), phone: true, layout: "tablet" }, phoneFill(f, vw, vh));
    }
    const s = Math.min(READ_SCALE, fit, tall);
    // Open, the right page fills the window: as large as the margins allow, its spine at the left margin (or, on a window too short for
    // that, the page centred across), the page centred between the top and bottom margins.
    const M = RIGHT_PAGE_MARGIN;
    const pw = BOOK_SIZE.w * DP_PER_UNIT * f.scale;
    const ph = BOOK_SIZE.h * DP_PER_UNIT * f.scale;
    const k = Math.min((vw - M.spine - M.right) / pw, (vh - M.top - M.bottom) / ph);
    const spine = Math.max(M.spine, (vw - pw * k) / 2 - (M.right - M.spine) / 2);
    const mid = M.top + (vh - M.top - M.bottom) / 2;
    const o = toDesk(f, spine, mid);
    return { x: c.x, y: c.y, openScale: k, waitScale: Math.min(READ_SCALE, tall), phone: false, layout: "tablet", openX: o.x, openY: o.y, rightPage: true, spreadScale: s, fill: null };
  }
  if (!isPhoneWidth(vw, vh)) {
    const s = readScaleFor(f, vh);
    return s >= READ_SCALE ? DESK_PLACE : centred({ x: READ_CENTRE.x, y: READ_CENTRE.y, openScale: s, waitScale: s, phone: false, layout: "desk" });
  }
  const c = readCentre(f, vw, vh);
  // Open, the two pages fit the width; waiting, the book stays inside the window, centred.
  const fit = (PHONE_OPEN_FILL * vw) / (2 * BOOK_SIZE.w * DP_PER_UNIT * f.scale);
  const waitFit = (PHONE_WAIT_FILL * vw) / (BOOK_SIZE.w * DP_PER_UNIT * f.scale);
  return centred({ x: c.x, y: c.y, openScale: Math.min(READ_SCALE, fit), waitScale: Math.min(READ_SCALE, waitFit), phone: true, layout: "desk" }, phoneFill(f, vw, vh));
}

/** The waiting pose for a place: WAIT_POSE itself off phones; on a phone it is centred on the visible window (same size, straight). */
export function waitPoseFor(place: ReadPlace = DESK_PLACE): BookPoseState {
  return place === DESK_PLACE ? WAIT_POSE : { x: place.x, y: place.y, rotDeg: 0, scale: place.waitScale };
}

/** The open pose for a place: OPEN_POSE itself off phones; on a phone centred on the visible window and fitted to its width. */
export function openPoseFor(place: ReadPlace = DESK_PLACE): BookPoseState {
  return place === DESK_PLACE ? OPEN_POSE : { x: place.openX, y: place.openY, rotDeg: 0, scale: place.openScale };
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
      return restPoseFor(place.layout);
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
 * The frame the spread views (Work, Playground, About) are given: the desk frame grown by READ_SCALE (or `k`, the open book's scale for
 * this window: readPlace's openScale) about the desk's centre.
 * Then `spreadRect(readFrame(f), OPEN_POSE, d.w, d.h)` is exactly the open book's pages, and the view's own `scale(frame.scale)`
 * grows its content with them. The centre stays where it was in the window.
 */
/**
 * The frame the open book's HTML spreads are drawn in: as readFrame (the spreads are laid out round READ_CENTRE at READ_SCALE), moved so
 * READ_CENTRE lands on this place's open spine, at its open size. On a phone, the plain readFrame (its sheet draws the pages).
 */
export function spreadFrameFor(f: Frame, place: ReadPlace): Frame {
  if (place.phone) return readFrame(f);
  const k = place.openScale;
  return { scale: f.scale * k, ox: f.ox + place.openX * f.scale - READ_CENTRE.x * f.scale * k, oy: f.oy + place.openY * f.scale - READ_CENTRE.y * f.scale * k };
}

export function readFrame(f: Frame, centre: { x: number; y: number } = READ_CENTRE, k: number = READ_SCALE): Frame {
  return { scale: f.scale * k, ox: f.ox + centre.x * f.scale * (1 - k), oy: f.oy + centre.y * f.scale * (1 - k) };
}

/**
 * The coaster under the cup: round kraft board, 256 mockup px across (1.196 times the lid), centred on (1492, 870) while the lid is centred on
 * (1498, 860), so the board is offset from the cup's axis by `shiftX`, `shiftZ` (scene units; +x right, +z down the screen). 0.0125 scene units
 * thick is about 3 mm (the cup, 0.42 tall at 1x, is about 150 mm at 1.09x).
 */
export const COASTER = {
  diameter: COASTER_BOX.d / DP_PER_UNIT,
  thick: 0.0125,
  shiftX: (COASTER_BOX.c.x - LID_BOX.c.x) / DP_PER_UNIT,
  shiftZ: (COASTER_BOX.c.y - LID_BOX.c.y) / DP_PER_UNIT,
};
