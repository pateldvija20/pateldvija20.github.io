/**
 * Is a desk-px point over the 3D book or the cup? Pure geometry from bookPose.ts.
 * FlatDesk uses it to ignore a click that belongs to the 3D object on top (on touch there is no hover,
 * so the scene's hit state, scene/hit.tsx, has not been raised when the tap lands).
 * Closed-book footprint only: whenever the book is open an HTML view covers it and takes the click.
 */
import { BOOK_POSE, BOOK_REST_SCALE, BOOK_SIZE, CUP_POSE, LID_R } from "./bookPose.ts";
import { DP_PER_UNIT } from "./deskSpace.ts";

/** Radius of the cup seen from above (it stands straight, so only the lid shows) in scene units, a touch generous for its hover lift. */
const CUP_R = LID_R * CUP_POSE.scale * 1.1;

export function overScene(x: number, y: number): boolean {
  // The cup
  if (Math.hypot(x - CUP_POSE.x, y - CUP_POSE.y) <= CUP_R * DP_PER_UNIT) return true;

  // Into the book's flat frame (units from the centre, x right, z down)
  const rad = (-BOOK_POSE.rotDeg * Math.PI) / 180;
  const dx = (x - BOOK_POSE.x) / DP_PER_UNIT;
  const dy = (y - BOOK_POSE.y) / DP_PER_UNIT;
  const u = dx * Math.cos(rad) - dy * Math.sin(rad);
  const v = dx * Math.sin(rad) + dy * Math.cos(rad);

  const hw = (BOOK_SIZE.w * BOOK_REST_SCALE) / 2;
  const hh = (BOOK_SIZE.h * BOOK_REST_SCALE) / 2;
  return Math.abs(u) <= hw && Math.abs(v) <= hh;
}
