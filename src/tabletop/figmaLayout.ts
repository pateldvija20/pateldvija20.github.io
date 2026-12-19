/**
 * The desk's layout, from Dvija's Figma mockup (file EWmuDGZpTlw7EOVzJ5BhTZ, node 5:20759, a 1728 x 1117 frame), read 8 Dec.
 * Pure numbers: no React, no three.
 *
 * The mockup frame maps onto desk px exactly as the desk fits a 1728 x 1117 window (deskFrame), so at that window size the desk is the
 * mockup, and at any other size it scales and fits as it always has. Each Figma object is given by its own top-left corner before rotation
 * (rotation is about that corner) and Figma rotates counter-clockwise, so the CSS rotation is the negative of Figma's.
 */
import { deskFrame, toDesk } from "./deskSpace.ts";

export const FIGMA_FRAME = { w: 1728, h: 1117 };
/** The frame-to-desk mapping: desk = (frame - origin) / scale. */
export const FIGMA_MAP = deskFrame(FIGMA_FRAME.w, FIGMA_FRAME.h);

/** A length in mockup px, as desk px. */
export const figLen = (n: number): number => n / FIGMA_MAP.scale;
/** A point in mockup px, as a desk point. */
export const figPoint = (x: number, y: number): { x: number; y: number } => toDesk(FIGMA_MAP, x, y);

/** A box given as Figma gives it (top-left before rotation, size, CSS rotation in degrees clockwise): its top-left, size and centre in desk px. */
export function figBox(x: number, y: number, w: number, h: number, cssRotDeg: number) {
  const a = (cssRotDeg * Math.PI) / 180;
  const cx = x + (w / 2) * Math.cos(a) - (h / 2) * Math.sin(a);
  const cy = y + (w / 2) * Math.sin(a) + (h / 2) * Math.cos(a);
  const tl = figPoint(x, y);
  const c = figPoint(cx, cy);
  return { x: tl.x, y: tl.y, w: figLen(w), h: figLen(h), rot: cssRotDeg, cx: c.x, cy: c.y };
}

/** Lilac mat (`Rectangle 1`), radius 15: straight, behind most of the desk (Dvija's Figma 1:3660, 13 Dec). */
export const LILAC_BOX = { ...figBox(134, 85, 1461, 947, 0), radius: figLen(15) };
/** Cutting mat (`cutting-mat-50x35`), radius 12: over the lilac mat's left, its top-left corner at the frame's top (Figma 1:3660, 13 Dec). */
export const CUTTING_BOX = { ...figBox(106.7, 0, 1461, 1062.5, 14.982), radius: figLen(12) };
/** Résumé (`CV V1`), radius 8.9. */
export const RESUME_BOX = { ...figBox(222, 196.8, 682.6, 883.4, -11.557), radius: figLen(8.9) };
/**
 * The WORK book's visible outline in the mockup (the 3D book seen from above). Moved 178 px left and 8 up from the mockup's 627.8, 113.7
 * (Dvija, 15 Dec: "move the book within the orange area", a box she drew over the desk), so it sits further onto the résumé.
 */
export const BOOK_BOX = figBox(449.8, 105.7, 677, 839, 4.473);
/** Coaster (`Frame 1077`): a circle, centre (1492, 870), 256 across. */
export const COASTER_BOX = { c: figPoint(1492, 870), d: figLen(256) };
/** Cup lid (`Mask group`): centre (1498, 860), 214 across. The coaster is 256 / 214 = 1.196 times the lid. */
export const LID_BOX = { c: figPoint(1498, 860), d: figLen(214) };
