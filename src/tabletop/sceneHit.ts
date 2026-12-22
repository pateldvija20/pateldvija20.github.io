/**
 * Is a desk-px point over the 3D book or the cup? Pure geometry from bookPose.ts.
 * FlatDesk uses it to ignore a click that belongs to the 3D object on top (on touch there is no hover,
 * so the scene's hit state, scene/hit.tsx, has not been raised when the tap lands).
 * Closed-book footprint only: whenever the book is open an HTML view covers it and takes the click.
 */
import { BOOK_SIZE, CUP_POSE, LID_R, cupPoseFor, restPoseFor } from "./bookPose.ts";
import { deskLayout } from "./deskLayout.ts";
import { DP_PER_UNIT } from "./deskSpace.ts";

/** Radius of the cup seen from above (it stands straight, so only the lid shows) in scene units, a touch generous for its hover lift. */
const CUP_R = LID_R * CUP_POSE.scale * 1.1;

export function overScene(x: number, y: number): boolean {
  const layout = deskLayout();
  const CUP = cupPoseFor(layout);
  const BOOK_POSE = restPoseFor(layout);
  // The cup
  if (Math.hypot(x - CUP.x, y - CUP.y) <= CUP_R * DP_PER_UNIT) return true;

  // Into the book's flat frame (units from the centre, x right, z down)
  const rad = (-BOOK_POSE.rotDeg * Math.PI) / 180;
  const dx = (x - BOOK_POSE.x) / DP_PER_UNIT;
  const dy = (y - BOOK_POSE.y) / DP_PER_UNIT;
  const u = dx * Math.cos(rad) - dy * Math.sin(rad);
  const v = dx * Math.sin(rad) + dy * Math.cos(rad);

  // Its size where it lies now (smaller on a phone than on the desk).
  const hw = (BOOK_SIZE.w * BOOK_POSE.scale) / 2;
  const hh = (BOOK_SIZE.h * BOOK_POSE.scale) / 2;
  return Math.abs(u) <= hw && Math.abs(v) <= hh;
}

/** The closed book's four corners in desk px (its footprint from above), for whatever must look tucked under it. */
export function bookCorners(): { x: number; y: number }[] {
  const BOOK_POSE = restPoseFor(deskLayout());
  const t = (BOOK_POSE.rotDeg * Math.PI) / 180;
  const hw = ((BOOK_SIZE.w * BOOK_POSE.scale) / 2) * DP_PER_UNIT;
  const hh = ((BOOK_SIZE.h * BOOK_POSE.scale) / 2) * DP_PER_UNIT;
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([u, v]) => ({ x: BOOK_POSE.x + u * Math.cos(t) - v * Math.sin(t), y: BOOK_POSE.y + u * Math.sin(t) + v * Math.cos(t) }));
}
