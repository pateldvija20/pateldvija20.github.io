/**
 * The cup's contact-chat motion, written by the chat view and read by DeskCup every frame (a plain mutable object, so
 * nothing re-renders). `lift` is 0..1: the cup rises toward the camera, stands up to be seen from the side, grows and glides
 * to where `chatCup` says (at the chat panel's left edge). It rests at 0, and is 0 on the desk.
 */
export const cupRef = { lift: 0 };

/**
 * The visitor's name on the cup's sleeve: written by the chat view (a GSAP tween on `p`, 0 to 1, as the pen strokes lay it down),
 * read by the cup every frame. `name` is empty when nothing is written.
 */
export const sleeveInk = { name: "", p: 0 };

/** Where the cup's foot is in the chat view, in desk px, before the chat panel has reported its box (the panel's left edge, middle of the desk). */
export const CUP_CHAT = { x: 560, y: 640 };

/**
 * The chat panel writes this while it is mounted; the cup and the book read it every frame (no re-render).
 * `panel` is the panel's element: while it is set the cup stands in front of it (the canvas is raised above the panel and
 * ignores the pointer over the cup, so the panel stays clickable) and the book is clipped away wherever the panel is, so only
 * the cup draws over the panel. `x`, `y` are the cup's foot in desk px and `scale` its world scale in the chat.
 */
export const chatCup = { panel: null as HTMLElement | null, x: CUP_CHAT.x, y: CUP_CHAT.y, scale: 2.1 };

/** The cup's size in scene units (objects/Cup.tsx): the lid, which is on, is the widest part; and its height. */
const CUP_W = 0.31;
const CUP_H = 0.42;

/**
 * In the chat the cup stands upright seen from the side: turned -90 degrees about the horizontal axis (its top toward the top of
 * the screen, its front, with the sleeve and the written name, toward the viewer), and not turned about its own axis, so the name
 * reads the right way up.
 */
export const CHAT_TILT_DEG = -90;
export const CHAT_YAW_DEG = 0;
/** In the chat the cup leans a little, top to the left, as in Figma 219:45057 (a roll in the screen's plane). */
export const CHAT_ROLL_DEG = 8;

/** How much of the cup's height stands above the panel's top edge on a phone (where there is no room beside the panel). */
const ABOVE = 0.65;
/** Cup height as a share of the panel's height (desktop), and the same on a phone. */
const H_SHARE = 0.72;
const H_SHARE_NARROW = 0.26;
/** Desktop: the cup's centre x as a share of the panel's width, and its foot as a share of the panel's height (from the top). */
const CX_SHARE = 0.3;
const FOOT_SHARE = 0.87;

export type CupLayout = {
  /** The cup's width and height on screen, in px. */
  d: number;
  cupH: number;
  /** Screen px per scene unit. */
  pxPerUnit: number;
  /** The cup's centre x and the foot's y, in window px. */
  cx: number;
  footY: number;
  /** Room the log leaves for the cup: only on a phone (from the top edge); the desktop chat column is placed by CSS. */
  padLeft: number;
  padTop: number;
};

/**
 * Where the cup goes against a chat panel, in window px. Wide: large (0.72 of the panel's height), standing over the swirl's right
 * edge inside the panel (centre at 0.3 of its width, foot at 0.87 of its height). Narrow (a phone): small, standing on the
 * panel's top-left, part of it above the top edge. Pure.
 */
export function chatCupLayout(panel: { left: number; top: number; width: number; height: number }, narrow: boolean): CupLayout {
  const wantH = (narrow ? H_SHARE_NARROW : H_SHARE) * panel.height;
  const d = (wantH / CUP_H) * CUP_W;
  const pxPerUnit = d / CUP_W;
  const cupH = CUP_H * pxPerUnit;
  if (narrow) {
    const above = ABOVE * cupH;
    return { d, cupH, pxPerUnit, cx: panel.left + 0.3 * panel.width, footY: panel.top - above + cupH, padLeft: 0, padTop: Math.round(cupH - above + 10) };
  }
  return {
    d,
    cupH,
    pxPerUnit,
    cx: panel.left + CX_SHARE * panel.width,
    footY: panel.top + FOOT_SHARE * panel.height,
    padLeft: 0,
    padTop: 0,
  };
}
