/** The whole desk's lean toward the pointer, and the waiting book's tilt. Pure: no React, no three. */

/** The desk leans by at most this many px (desk-container translate) with the pointer at a window edge. Pure translation keeps R3F's pointer maths exact. */
export const LEAN_PX = 9;
/** And, when the browser can do it, this many degrees of perspective turn (kept off by default: see TabletopApp). */
export const LEAN_DEG = 0;
/** The waiting book's tilt toward the pointer, in radians, at a window edge. */
export const TILT_RAD = 0.16;

const clamp1 = (n: number) => (Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0);

/** Pointer in window px to -1..1 across and down (0 in the middle). */
export function pointerUnit(x: number, y: number, w: number, h: number): { x: number; y: number } {
  if (w <= 0 || h <= 0) return { x: 0, y: 0 };
  return { x: clamp1((x / w) * 2 - 1), y: clamp1((y / h) * 2 - 1) };
}

/** How far the desk shifts (px) for a pointer position: toward the pointer's side, opposite to how a parallax layer would move the far scene. */
export function leanOffset(p: { x: number; y: number }, on: boolean): { x: number; y: number } {
  if (!on) return { x: 0, y: 0 };
  return { x: -clamp1(p.x) * LEAN_PX, y: -clamp1(p.y) * LEAN_PX };
}

/** The waiting book's tilt about x and z (radians): the side nearest the pointer goes down, so its face leans toward it. */
export function bookTilt(p: { x: number; y: number }, on: boolean): { rx: number; rz: number } {
  if (!on) return { rx: 0, rz: 0 };
  return { rx: clamp1(p.y) * TILT_RAD, rz: -clamp1(p.x) * TILT_RAD };
}

/** The views that lean with the desk: the desk itself and a book waiting on it (Dvija, 18 Dec). An open book and the full-page readers hold still. */
export function leansIn(kind: string): boolean {
  return kind === "desk" || kind === "focus";
}
