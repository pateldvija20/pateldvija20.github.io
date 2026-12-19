/**
 * Is a desk-px point over the book while it waits (view "focus"): the book brought up, straight and centred?
 * Pure geometry from bookPose.ts. TabletopApp's `.desk-catch` uses it to leave such a click to the 3D book
 * (which opens it) instead of putting the book back, so a tap or a click with no earlier pointer move still opens it.
 */
import { BOOK_SIZE, WAIT_POSE, type BookPoseState } from "./bookPose.ts";
import { DP_PER_UNIT } from "./deskSpace.ts";

/** A little slack for the hover lift, the tilt toward the pointer and the desk's lean. */
const SLACK = 0.03;

/** `pose` is where the book waits: WAIT_POSE, or on a phone the same pose centred on the visible window (bookPose.waitPoseFor). */
export function overWaitingBook(x: number, y: number, pose: BookPoseState = WAIT_POSE): boolean {
  const unit = DP_PER_UNIT * pose.scale;
  const u = (x - pose.x) / unit;
  const v = (y - pose.y) / unit;
  return Math.abs(u) <= BOOK_SIZE.w / 2 + SLACK && Math.abs(v) <= BOOK_SIZE.h / 2 + SLACK;
}
