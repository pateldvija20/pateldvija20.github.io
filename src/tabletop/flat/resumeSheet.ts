/** Where the Resume sheet lies on the desk and where it comes up to. Pure numbers, shared by FlatDesk and ResumeViewer. */
import { DESK } from "../deskSpace.ts";
import { RESUME_BOX } from "../figmaLayout.ts";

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

/** Where it rises to: centred on the desk, straight, as big as the desk's height allows. The viewer grows from here. */
export const RESUME_RISEN: { x: number; y: number; w: number; h: number; rot: number } = (() => {
  const h = DESK.h * 0.86;
  return { x: DESK.w / 2, y: DESK.h / 2, w: h * PAGE_W_OVER_H, h, rot: 0 };
})();

/** How long the sheet takes to come up (and to go back down). The viewer waits this long before it shows. */
export const RISE_MS = 450;
