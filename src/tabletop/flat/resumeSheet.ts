/** Where the Resume sheet lies on the desk and where it comes up to. Pure numbers, shared by FlatDesk and ResumeViewer. */
import { DESK, toDesk, type Frame } from "../deskSpace.ts";
import { RESUME_BOX } from "../figmaLayout.ts";
import { TABLET_RESUME, deskLayout, type DeskLayout } from "../deskLayout.ts";
import { tabletPlace } from "../tabletPlaces.ts";

/** Sketch 01 pixels to desk px: the sketch's desk border spans (312,235) to (1690,1150). */
export const SK = DESK.w / 1378;
export const sk = (x: number, y: number): [number, number] => [(x - 312) * SK, (y - 235) * SK];

/** The real page's own proportions (public/assets/resume/page-1.png is 1836 x 2376). */
export const PAGE_W_OVER_H = 1836 / 2376;

/**
 * Where the sheet lies, in desk px, from the Figma mockup (figmaLayout.ts RESUME_BOX): centre (x, y), size (w, h) of the unrotated sheet, `rot`
 * in degrees clockwise (negative = top leans left).
 */
export const RESUME_RECT: { x: number; y: number; w: number; h: number; rot: number } = { x: RESUME_BOX.cx, y: RESUME_BOX.cy, w: RESUME_BOX.w, h: RESUME_BOX.h, rot: RESUME_BOX.rot };

/** On the tablet portrait desk: the same size, straight, tucked behind the book's left edge (deskLayout.ts). */
export const TABLET_RESUME_RECT: typeof RESUME_RECT = { ...RESUME_RECT, x: TABLET_RESUME.x, y: TABLET_RESUME.y, rot: TABLET_RESUME.rot };

/** Where the sheet lies in a layout; `k` is how big it is against its desk size (the tablet layout grows it on narrow windows). */
export function resumeRectFor(layout: DeskLayout): typeof RESUME_RECT & { k: number } {
  if (layout !== "tablet") return { ...RESUME_RECT, k: 1 };
  if (typeof window === "undefined") return { ...TABLET_RESUME_RECT, k: 1 };
  const p = tabletPlace("resume", window.innerWidth, window.innerHeight);
  return { ...TABLET_RESUME_RECT, x: p.x, y: p.y, rot: p.rot, k: p.k };
}

/** Where it rises to: centred on the desk, straight, as big as the desk's height allows. The viewer grows from here. */
export const RESUME_RISEN: { x: number; y: number; w: number; h: number; rot: number } = (() => {
  const h = DESK.h * 0.86;
  return { x: DESK.w / 2, y: DESK.h / 2, w: h * PAGE_W_OVER_H, h, rot: 0 };
})();

/**
 * Where it rises to in the current layout, in the frame's desk px. On the desk, RESUME_RISEN. On tablets and phones (Dvija, 18 Dec: the CV
 * opens the same way at every size) it is the middle of the window, straight, as big as the window allows with a margin all round.
 */
export function resumeRisen(frame: Frame): typeof RESUME_RISEN {
  if (deskLayout() !== "tablet" || typeof window === "undefined") return RESUME_RISEN;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const hPx = Math.min(vh * 0.8, (vw * 0.88) / PAGE_W_OVER_H);
  const c = toDesk(frame, vw / 2, vh / 2);
  const h = hPx / frame.scale;
  return { x: c.x, y: c.y, w: h * PAGE_W_OVER_H, h, rot: 0 };
}

/** How long the sheet takes to come up (and to go back down). The viewer waits this long before it shows. */
export const RISE_MS = 450;
