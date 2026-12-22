/**
 * The maths behind Billy & Buddy's falling coins (pure: no DOM, no timers, no random). Frame px, y down, the page being 1238.5 x 1601.16.
 *
 * The jar's pile is a height field: one surface height (smallest y = highest point) per column across the jar's inner width. A coin is a
 * flat slab (half width `hw`, half thickness `hh`, a rounded profile across it); it falls under gravity, lands where its underside first
 * meets the surface, bounces a little, slides sideways towards lower ground, then settles and raises the surface under it. When the pile
 * has reached the mouth a landing coin tips over the rim instead, rolls down the jar's shoulder and falls off the bottom of the page.
 */

export const JAR = {
  /** The body's inside (16 px in from the walls) and the neck's inside above it. */
  bodyL: 137,
  bodyR: 1103,
  neckL: 359,
  neckR: 878,
  /** Where the neck widens into the body. */
  shoulderY: 331,
  mouthY: 119,
  floorY: 1467,
  /** The jar's outside: the body, and the neck. */
  outerL: 119,
  outerR: 1119,
  neckOuterL: 344,
  neckOuterR: 894,
  pageH: 1601.16,
};

/** On the jar itself, by its outside edges (frame px): its body or its neck. */
export function onJarFrame(x: number, y: number): boolean {
  const body = x >= JAR.outerL && x <= JAR.outerR && y >= JAR.shoulderY && y <= JAR.floorY + 16;
  const neck = x >= JAR.neckOuterL && x <= JAR.neckOuterR && y >= JAR.mouthY - 16 && y <= JAR.shoulderY;
  return body || neck;
}

export const G = 7000;
export const COL_W = 12;
const BOUNCE_MIN = 650;
const RESTITUTION = 0.3;
const PROBE = 28;
const SLOPE_MIN = 12;
const TIP_MIN = 14;
/** How far a coin may sit above the pile beside it before it slides off (lower = flatter heaps; 80 let poured coins tower). */
const REPOSE = 46;
const SLIDE_A = 2600;
const FRICTION = 3;
/** A coin whose resting centre would be higher than this (the pile has reached the mouth) tips over the rim instead of settling. */
export const OVERFLOW_Y = 160;

export interface Field {
  x0: number;
  n: number;
  y: number[];
}

export function makeField(): Field {
  const n = Math.ceil((JAR.bodyR - JAR.bodyL) / COL_W);
  return { x0: JAR.bodyL, n, y: new Array<number>(n).fill(JAR.floorY) };
}

export function resetField(f: Field): void {
  f.y.fill(JAR.floorY);
}

/** A coin's size for the physics: half width, half thickness (the rest of the surface it carries), and half its drawn height. */
export interface Shape {
  hw: number;
  hh: number;
  vh: number;
}

/** A coin's thickness profile across it (1 at the middle, 0.4 at the rim). */
const prof = (u: number) => 0.4 + 0.6 * Math.sqrt(Math.max(0, 1 - u * u));

const colOf = (f: Field, x: number) => Math.min(f.n - 1, Math.max(0, Math.floor((x - f.x0) / COL_W)));

/** The centre height at which a coin at `x` comes to rest on the pile. */
export function contactY(f: Field, x: number, s: Shape): number {
  let best = Infinity;
  const c1 = colOf(f, x + s.hw);
  for (let c = colOf(f, x - s.hw); c <= c1; c++) {
    const u = Math.max(-1, Math.min(1, (f.x0 + (c + 0.5) * COL_W - x) / s.hw));
    const v = f.y[c]! - s.hh * prof(u);
    if (v < best) best = v;
  }
  return best;
}

/** Records a coin resting with its centre at (x, y): the surface under it rises to its top. */
export function raise(f: Field, x: number, y: number, s: Shape): void {
  const c1 = colOf(f, x + s.hw);
  for (let c = colOf(f, x - s.hw); c <= c1; c++) {
    const u = Math.max(-1, Math.min(1, (f.x0 + (c + 0.5) * COL_W - x) / s.hw));
    const top = y - s.hh * prof(u);
    if (top < f.y[c]!) f.y[c] = top;
  }
}

/** The highest point of the pile under a coin at x. */
export function topUnder(f: Field, x: number, s: Shape): number {
  let best = Infinity;
  const c1 = colOf(f, x + s.hw);
  for (let c = colOf(f, x - s.hw); c <= c1; c++) best = Math.min(best, f.y[c]!);
  return best;
}

/** How far a coin's centre may go sideways at height y: inside the neck while its top is above the shoulder, else inside the body. */
export function limitsX(s: Shape, y: number, tuck = false): { lo: number; hi: number } {
  // A coin sliding on the pile may tuck its top edge under the shoulder (its centre below it), so the heap spreads out under the shoulders
  // instead of the neck filling while the sides beside it are still empty.
  const neck = (tuck ? y - s.vh * 0.3 : y - s.vh) < JAR.shoulderY;
  const l = neck ? JAR.neckL : JAR.bodyL;
  const r = neck ? JAR.neckR : JAR.bodyR;
  return { lo: l + s.hw, hi: r - s.hw };
}

/** Whether a coin that would rest with its centre at `y` means the pile has reached the mouth. */
export function overflowing(y: number): boolean {
  return y < OVERFLOW_Y;
}

export type Mode = "air" | "slide" | "done" | "spill" | "gone";

export interface Body extends Shape {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Tilt (deg) on top of the drawn shape, its spin, and the tilt it comes to rest at. */
  rot: number;
  vrot: number;
  restRot: number;
  /** +1 or -1: which way a landing tips it. */
  spin: number;
  mode: Mode;
  /** Seconds spent sliding. */
  slid: number;
  /** Which way it tips over the rim. */
  dir: number;
  /** A fixed resting height (the designed pile coins land at their drawn place and do not touch the field). */
  floor?: number;
  /** For those, the x they steer to once below the shoulder. */
  tx?: number;
}

export function makeBody(x: number, y: number, s: Shape, o: Partial<Body> = {}): Body {
  return { ...s, x, y, vx: 0, vy: 0, rot: 0, vrot: 0, restRot: 0, spin: 1, mode: "air", slid: 0, dir: 1, ...o };
}

/** True once a settled coin has stopped wobbling. */
export function isStill(b: Body): boolean {
  return b.mode === "done" && Math.abs(b.rot - b.restRot) < 0.1 && Math.abs(b.vrot) < 1;
}

function springRot(b: Body, h: number): void {
  b.vrot += (-380 * (b.rot - b.restRot) - 18 * b.vrot) * h;
  b.rot += b.vrot * h;
}

function tip(f: Field, b: Body): void {
  b.mode = "spill";
  b.dir = b.x < (JAR.neckL + JAR.neckR) / 2 ? -1 : 1;
  b.vx = b.dir * 260;
  b.vy = -900;
  b.vrot = b.dir * 320;
}

/** The support under a coin that is tipping over: the pile in the neck, the jar's shoulder outside it, nothing past the jar's edge. */
function spillGround(f: Field, b: Body): number {
  if (b.x >= JAR.neckOuterL && b.x <= JAR.neckOuterR) return contactY(f, Math.min(JAR.neckR - b.hw, Math.max(JAR.neckL + b.hw, b.x)), b);
  if (b.dir < 0 && b.x >= JAR.outerL && b.x < JAR.neckOuterL) return JAR.shoulderY - b.hh * 1.2;
  if (b.dir > 0 && b.x > JAR.neckOuterR && b.x <= JAR.outerR) return JAR.shoulderY - b.hh * 1.2;
  return Infinity;
}

function sub(f: Field, b: Body, h: number): number {
  let impact = 0;
  if (b.mode === "done") {
    springRot(b, h);
    return 0;
  }
  if (b.mode === "air") {
    b.vy += G * h;
    if (b.tx !== undefined && b.y - b.vh > JAR.shoulderY) b.vx += (300 * (b.tx - b.x) - 35 * b.vx) * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.rot += b.vrot * h;
    const lim = limitsX(b, b.y);
    if (b.x < lim.lo) {
      b.x = lim.lo;
      b.vx = Math.abs(b.vx) * 0.3;
    } else if (b.x > lim.hi) {
      b.x = lim.hi;
      b.vx = -Math.abs(b.vx) * 0.3;
    }
    const g = b.floor ?? contactY(f, b.x, b);
    if (b.y >= g) {
      b.y = g;
      impact = b.vy;
      b.vrot += b.spin * Math.min(120, impact * 0.03);
      if (b.floor === undefined && overflowing(g)) tip(f, b);
      else if (b.vy > BOUNCE_MIN) {
        b.vy = -b.vy * RESTITUTION;
        b.vx *= 0.7;
        b.spin = -b.spin;
      } else {
        b.vy = 0;
        if (b.floor !== undefined) {
          if (b.tx !== undefined) b.x = b.tx;
          b.mode = "done";
        } else {
          b.mode = "slide";
          // Landing on other coins rather than the jar's floor, a coin skids off sideways (a poured coin never lands square on the one below).
          // Downhill only, and not out of a hollow (both sides higher): that is where coins should gather.
          if (g < JAR.floorY - b.hh * 2) {
            const lim = limitsX(b, b.y, true);
            const yl = contactY(f, Math.max(lim.lo, b.x - b.hw), b);
            const yr = contactY(f, Math.min(lim.hi, b.x + b.hw), b);
            const drop = Math.max(yl, yr) - g;
            if (drop > SLOPE_MIN) b.vx += (yl > yr ? -1 : 1) * Math.min(320, 60 + drop * 1.2 + Math.random() * 60);
          }
        }
      }
    }
    return impact;
  }
  if (b.mode === "slide") {
    b.slid += h;
    springRot(b, h);
    const lim = limitsX(b, b.y, true);
    const here = contactY(f, b.x, b);
    // Off the middle of whatever carries it, it tips towards the lower side; otherwise it slides down any slope under it.
    const nar: Shape = { hw: b.hw * 0.3, hh: b.hh, vh: b.vh };
    const off = contactY(f, b.x, nar) - here;
    let down: number;
    let dir: number;
    if (off > TIP_MIN) {
      const l = contactY(f, Math.max(lim.lo, b.x - b.hw * 0.5), nar);
      const r = contactY(f, Math.min(lim.hi, b.x + b.hw * 0.5), nar);
      down = off;
      dir = l > r ? -1 : 1;
    } else {
      const yL = b.x - PROBE >= lim.lo ? contactY(f, b.x - PROBE, b) : -Infinity;
      const yR = b.x + PROBE <= lim.hi ? contactY(f, b.x + PROBE, b) : -Infinity;
      down = Math.max(yL, yR) - here;
      dir = yL > yR ? -1 : 1;
      // Too far above the ground around it, a heap sheds the coin (the angle of repose).
      // Probed up to the walls (clamped, not skipped), so a coin by a wall or in the neck still sheds.
      const far = b.hw + 60;
      const pl = Math.max(lim.lo, b.x - far);
      const pr = Math.min(lim.hi, b.x + far);
      const rL = b.x - pl > b.hw * 0.35 ? contactY(f, pl, nar) - here : -Infinity;
      const rR = pr - b.x > b.hw * 0.35 ? contactY(f, pr, nar) - here : -Infinity;
      if (Math.max(rL, rR) > REPOSE) {
        down = Math.max(rL, rR);
        dir = rL > rR ? -1 : 1;
      }
    }
    if (down > SLOPE_MIN) b.vx += dir * SLIDE_A * h;
    b.vx -= b.vx * Math.min(1, FRICTION * h + (down > SLOPE_MIN ? 0 : 12 * h));
    b.x += b.vx * h;
    let blocked = false;
    if (b.x < lim.lo) {
      b.x = lim.lo;
      b.vx = 0;
      blocked = dir < 0 && down > SLOPE_MIN;
    } else if (b.x > lim.hi) {
      b.x = lim.hi;
      b.vx = 0;
      blocked = dir > 0 && down > SLOPE_MIN;
    }
    const g = contactY(f, b.x, b);
    if (g - b.y > 6) {
      b.mode = "air";
      b.vy = 0;
    } else b.y = g;
    if (b.mode === "slide") {
      if (overflowing(g)) tip(f, b);
      else if ((down <= SLOPE_MIN && Math.abs(b.vx) < 10) || blocked || b.slid > 3) {
        // It rests tilted to the ground under it, so a heap reads as a heap rather than a stack of flat discs.
        const yl = contactY(f, Math.max(lim.lo, b.x - b.hw * 0.6), { hw: b.hw * 0.3, hh: b.hh, vh: b.vh });
        const yr = contactY(f, Math.min(lim.hi, b.x + b.hw * 0.6), { hw: b.hw * 0.3, hh: b.hh, vh: b.vh });
        const lean = (Math.atan2(yr - yl, b.hw * 1.2) * 180) / Math.PI;
        b.restRot = Math.max(-20, Math.min(20, b.restRot * 0.5 + lean * 0.8));
        raise(f, b.x, b.y, b);
        b.vx = 0;
        b.mode = "done";
      }
    }
    return 0;
  }
  if (b.mode === "spill") {
    b.vy += G * h;
    b.vx += b.dir * 600 * h;
    if (Math.abs(b.vx) > 330) b.vx = b.dir * 330;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.rot += b.vrot * h;
    const g = spillGround(f, b);
    if (b.y >= g) {
      b.y = g;
      impact = b.vy;
      b.vy = b.vy > BOUNCE_MIN ? -b.vy * 0.35 : 0;
    }
    if (b.y - b.vh > JAR.pageH + 80 || b.x < -500 || b.x > 1800) b.mode = "gone";
    return impact;
  }
  return 0;
}

/** One frame of a coin's life. Returns the speed of any impact in it (0 when none). Sub-stepped so a slow frame cannot tunnel. */
export function stepBody(f: Field, b: Body, dt: number): number {
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  let impact = 0;
  for (let i = 0; i < n; i++) {
    impact = Math.max(impact, sub(f, b, h));
    if (b.mode === "gone") break;
  }
  return impact;
}
