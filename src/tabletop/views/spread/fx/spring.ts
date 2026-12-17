/** Pure helpers for the Billy & Buddy coins: a damped spring, the push from the pointer, and keeping a coin inside the jar. */

export interface Spring {
  x: number;
  v: number;
}

/** One damped-spring step towards `target` (stiffness k, damping c), sub-stepped so a slow frame cannot blow it up. */
export function springStep(s: Spring, target: number, k: number, c: number, dt: number): void {
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (k * (target - s.x) - c * s.v) * h;
    s.x += s.v * h;
  }
}

/** True once a spring has come to rest on its target. */
export function atRest(s: Spring, target: number, eps = 0.05): boolean {
  return Math.abs(s.x - target) < eps && Math.abs(s.v) < eps;
}

export interface Push {
  dx: number;
  dy: number;
  /** 0 at the edge of the pointer's reach, 1 under the pointer. */
  fall: number;
  /** Which way the coin is on the pointer: +1 to its right, -1 to its left. */
  side: 1 | -1;
}

/** Where the pointer wants a coin resting at (cx, cy): away from it, by up to `max`, within `reach`. */
export function pushFor(cx: number, cy: number, px: number, py: number, reach: number, max: number): Push {
  const ox = cx - px;
  const oy = cy - py;
  const d = Math.hypot(ox, oy);
  if (d >= reach) return { dx: 0, dy: 0, fall: 0, side: ox >= 0 ? 1 : -1 };
  const t = 1 - d / reach;
  const fall = Math.pow(t, 1.2);
  const ux = d < 1e-3 ? 0 : ox / d;
  const uy = d < 1e-3 ? -1 : oy / d;
  return { dx: ux * max * fall, dy: uy * max * fall, fall, side: ox >= 0 ? 1 : -1 };
}

export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Limits an offset (dx, dy) so the coin's resting box, moved by it, stays inside `bounds`. A coin already outside is never pulled in; it just may not go further out. */
export function clampOffset(rest: Box, dx: number, dy: number, bounds: Box): { dx: number; dy: number } {
  const loX = Math.min(bounds.l - rest.l, 0);
  const hiX = Math.max(bounds.r - rest.r, 0);
  const loY = Math.min(bounds.t - rest.t, 0);
  const hiY = Math.max(bounds.b - rest.b, 0);
  return { dx: dx < loX ? loX : dx > hiX ? hiX : dx, dy: dy < loY ? loY : dy > hiY ? hiY : dy };
}
