/**
 * Keeping the cup off the book (Dvija, 18 Dec: "the coffee cup and coaster should never go on top of the book").
 *
 * While the window is dragged between layouts the book and the cup glide along their own paths, and near a square window those paths
 * cross. Instead of letting them overlap, the cup and its coaster are nudged aside, just far enough to stay clear of the resting book
 * with a small gap, straight out from the book's centre. The nudge is 0 whenever they are apart, so at rest nothing moves, and it
 * grows smoothly from 0 as they would meet. Read every frame by DeskCup and Coaster.
 */
import { BOOK_REST_SCALE, BOOK_SIZE, COASTER, CUP_POSE, cupPoseFor, deskToWorld, restPoseFor } from "./bookPose.ts";
import { carried } from "./layoutMove.ts";

/** How far (world units, x and z) to move the cup and coaster now so the coaster stays clear of the book. */
export function cupNudge(vw: number = window.innerWidth, vh: number = window.innerHeight): { x: number; z: number } {
  const book = carried("book", (l) => {
    const r = restPoseFor(l);
    return { x: r.x, y: r.y, rot: r.rotDeg, k: r.scale / BOOK_REST_SCALE };
  }, vw, vh);
  const cup = carried("cup", (l) => ({ ...cupPoseFor(l), rot: 0, k: cupPoseFor(l).scale / CUP_POSE.scale }), vw, vh);
  const kBook = BOOK_REST_SCALE * book.scale;
  // The coaster's centre and radius, in world units.
  const c = deskToWorld(cup.x, cup.y);
  const r = (COASTER.diameter / 2) * cup.scale;
  // Into the book's own frame (its centre, unturned).
  const b = deskToWorld(book.x, book.y);
  const a = (-book.rot * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = c.x + COASTER.shiftX * cup.scale - b.x;
  const dz = c.z + COASTER.shiftZ * cup.scale - b.z;
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  // Clear means the coaster's centre stays outside the book's outline grown by the coaster's radius and a fifth more (round at the
  // corners), so the coaster's edge never reaches the book.
  const hw = (BOOK_SIZE.w * kBook) / 2;
  const hh = (BOOK_SIZE.h * kBook) / 2;
  const gap = r * 1.2;
  const dist = (pu: number, pv: number) => {
    const qx = Math.abs(pu) - hw;
    const qy = Math.abs(pv) - hh;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - gap;
  };
  if (dist(u, v) >= 0) return { x: 0, z: 0 };
  // Pushed straight out from the book's centre, so the push turns smoothly as the two pass rather than switching sides; just far enough.
  const len = Math.hypot(u, v) || 1e-6;
  const ux = u / len;
  const vy = v / len;
  let lo = len;
  let hi = len + 2 * (hw + hh + gap);
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (dist(ux * mid, vy * mid) < 0) lo = mid;
    else hi = mid;
  }
  const du = ux * (hi - len);
  const dv = vy * (hi - len);
  // Back into world axes.
  return { x: du * cos + dv * sin, z: -du * sin + dv * cos };
}
