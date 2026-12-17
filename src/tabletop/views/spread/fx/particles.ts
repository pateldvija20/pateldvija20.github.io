/**
 * Greenera's bottles as particles. Pure maths, no DOM.
 *
 * A bottle is sampled into small white particles on a jittered grid, each with a home. The pointer pushes particles radially away (more the closer
 * they are, harder the faster it moves, and dragged a little along its path), and each particle is a damped spring back to its home, so the hole
 * heals itself in about a second. Only particles that have been disturbed are in the `active` list; a particle at home costs nothing.
 * All positions are in the art's frame px (the page is 1238.5 wide).
 */

/** Distance between particles in frame px: about a screen pixel at the book's usual size. */
export const SPACING = 2.5;
/** How far the pointer's push reaches, in frame px. */
export const REACH = 80;
/** Radial push (frame px / s^2) at the pointer, before the speed boost. */
export const PUSH = 19000;
/** How much of the pointer's own velocity a particle picks up (1 / s). */
export const DRAG = 4.5;
/** Spring stiffness (1 / s^2) and damping ratio: stiffness 30 and 0.65 settle in about 1.8 s (grains fly further and stay in the air longer, Dvija 10 Dec) with a faint overshoot. */
export const STIFFNESS = 30;
export const DAMPING = 0.65;
/** A particle this close to home and this slow is home. */
const SETTLE_D2 = 0.04;
const SETTLE_V2 = 1;

export interface Sample {
  n: number;
  hx: Float32Array;
  hy: Float32Array;
  /** Coverage 0..255 of the particle's cell (edge cells are partial). */
  a: Uint8Array;
}

/** Seeded hash to 0..1 (cheap integer mix), so a bottle samples the same every run. */
export function hash01(i: number, seed = 0): number {
  let t = (Math.imul(i ^ (seed * 0x9e3779b1), 0x85ebca6b) + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Samples particles from an alpha raster (w x h, `res` raster px per frame px, its top-left at frame (ox, oy)). One particle per `spacing` cell
 * whose coverage is above a sliver, homed near the cell's centre (a little jitter, so scattered particles do not read as a grid).
 */
export function sampleParticles(alpha: ArrayLike<number>, w: number, h: number, res: number, ox: number, oy: number, spacing = SPACING, seed = 1): Sample {
  const cs = spacing * res;
  const cols = Math.ceil(w / cs);
  const rows = Math.ceil(h / cs);
  const cap = cols * rows;
  const hx = new Float32Array(cap);
  const hy = new Float32Array(cap);
  const a = new Uint8Array(cap);
  let n = 0;
  const S = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let j = 0; j < S; j++) {
        const py = Math.min(h - 1, Math.floor((r + (j + 0.5) / S) * cs));
        for (let i = 0; i < S; i++) {
          const px = Math.min(w - 1, Math.floor((c + (i + 0.5) / S) * cs));
          sum += alpha[py * w + px];
        }
      }
      const cov = sum / (S * S);
      if (cov < 14) continue;
      const k = r * cols + c;
      hx[n] = ox + (c + 0.5 + (hash01(k, seed) - 0.5) * 0.5) * spacing;
      hy[n] = oy + (r + 0.5 + (hash01(k, seed + 7) - 0.5) * 0.5) * spacing;
      a[n] = Math.min(255, Math.round(cov));
      n++;
    }
  }
  return { n, hx: hx.slice(0, n), hy: hy.slice(0, n), a: a.slice(0, n) };
}

/** Particle homes bucketed into square cells, so "who is near the pointer" never scans the whole bottle. */
export interface Grid {
  cell: number;
  x0: number;
  y0: number;
  cols: number;
  rows: number;
  start: Int32Array;
  items: Int32Array;
}

export function buildGrid(hx: Float32Array, hy: Float32Array, n: number, cell = 16): Grid {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (hx[i] < minX) minX = hx[i];
    if (hx[i] > maxX) maxX = hx[i];
    if (hy[i] < minY) minY = hy[i];
    if (hy[i] > maxY) maxY = hy[i];
  }
  if (!n) {
    minX = minY = maxX = maxY = 0;
  }
  const cols = Math.floor((maxX - minX) / cell) + 1;
  const rows = Math.floor((maxY - minY) / cell) + 1;
  const start = new Int32Array(cols * rows + 1);
  const at = (i: number) => Math.floor((hy[i] - minY) / cell) * cols + Math.floor((hx[i] - minX) / cell);
  for (let i = 0; i < n; i++) start[at(i) + 1]++;
  for (let c = 0; c < cols * rows; c++) start[c + 1] += start[c];
  const fill = start.slice(0, cols * rows);
  const items = new Int32Array(n);
  for (let i = 0; i < n; i++) items[fill[at(i)]++] = i;
  return { cell, x0: minX, y0: minY, cols, rows, start, items };
}

export interface Field {
  n: number;
  hx: Float32Array;
  hy: Float32Array;
  a: Uint8Array;
  px: Float32Array;
  py: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  /** Per-particle push strength (0.6..1.4), so a hole breaks up into a scatter and not a clean ring. */
  mass: Float32Array;
  /** 1 while the particle is away from home (and in `active`). */
  live: Uint8Array;
  active: Int32Array;
  nActive: number;
  grid: Grid;
  /** Bounds of the active particles' positions and homes, frame px (valid when nActive > 0). */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function createField(s: Sample): Field {
  const mass = new Float32Array(s.n);
  for (let i = 0; i < s.n; i++) mass[i] = 0.6 + 0.8 * hash01(i, 31);
  return {
    n: s.n,
    hx: s.hx,
    hy: s.hy,
    a: s.a,
    px: s.hx.slice(),
    py: s.hy.slice(),
    vx: new Float32Array(s.n),
    vy: new Float32Array(s.n),
    mass,
    live: new Uint8Array(s.n),
    active: new Int32Array(s.n),
    nActive: 0,
    grid: buildGrid(s.hx, s.hy, s.n),
    minX: 0,
    minY: 0,
    maxX: 0,
    maxY: 0,
  };
}

/** The pointer's path over one frame: from (x0, y0) to (x1, y1), moving at (vx, vy) frame px / s. */
export interface Pointer {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  vx: number;
  vy: number;
}

/** Squared distance from (px, py) to the segment, and the nearest point on it. */
export function nearestOnSegment(px: number, py: number, p: Pointer, out: { x: number; y: number }): number {
  const dx = p.x1 - p.x0;
  const dy = p.y1 - p.y0;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 1e-9 ? ((px - p.x0) * dx + (py - p.y0) * dy) / l2 : 1;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  out.x = p.x0 + dx * t;
  out.y = p.y0 + dy * t;
  const ex = px - out.x;
  const ey = py - out.y;
  return ex * ex + ey * ey;
}

const NEAR = { x: 0, y: 0 };

/** Wakes every particle at home that the pointer's path passes within `reach` of. Returns how many woke. */
export function disturb(f: Field, p: Pointer, reach = REACH): number {
  const g = f.grid;
  const c0 = Math.max(0, Math.floor((Math.min(p.x0, p.x1) - reach - g.x0) / g.cell));
  const c1 = Math.min(g.cols - 1, Math.floor((Math.max(p.x0, p.x1) + reach - g.x0) / g.cell));
  const r0 = Math.max(0, Math.floor((Math.min(p.y0, p.y1) - reach - g.y0) / g.cell));
  const r1 = Math.min(g.rows - 1, Math.floor((Math.max(p.y0, p.y1) + reach - g.y0) / g.cell));
  const r2 = reach * reach;
  let woke = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cell = r * g.cols + c;
      for (let k = g.start[cell]; k < g.start[cell + 1]; k++) {
        const i = g.items[k];
        if (f.live[i]) continue;
        if (nearestOnSegment(f.hx[i], f.hy[i], p, NEAR) >= r2) continue;
        f.live[i] = 1;
        f.active[f.nActive++] = i;
        woke++;
      }
    }
  }
  return woke;
}

/**
 * Advances every active particle by dt seconds: the pointer's push (if `p`), then the spring home. Particles that have come home are dropped
 * from the active list. Returns the number still active. A particle in the pointer's reach is never counted as home, so a held pointer holds
 * its hole open.
 */
export function step(f: Field, p: Pointer | null, dt: number, reach = REACH): number {
  dt = Math.min(dt, 1 / 30);
  const k = STIFFNESS;
  const c = 2 * DAMPING * Math.sqrt(STIFFNESS);
  const speed = p ? Math.hypot(p.vx, p.vy) : 0;
  const boost = 0.55 + 0.9 * Math.min(1, speed / 1400);
  const r2 = reach * reach;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let keep = 0;
  for (let n = 0; n < f.nActive; n++) {
    const i = f.active[n];
    let x = f.px[i];
    let y = f.py[i];
    let vx = f.vx[i];
    let vy = f.vy[i];
    let ax = -k * (x - f.hx[i]) - c * vx;
    let ay = -k * (y - f.hy[i]) - c * vy;
    let pushed = false;
    if (p) {
      const d2 = nearestOnSegment(x, y, p, NEAR);
      if (d2 < r2) {
        pushed = true;
        const d = Math.sqrt(d2);
        const t = 1 - d / reach;
        const w = t * t * (3 - 2 * t);
        let ux: number;
        let uy: number;
        if (d > 1e-3) {
          ux = (x - NEAR.x) / d;
          uy = (y - NEAR.y) / d;
        } else {
          const ang = hash01(i, 5) * 6.2831853;
          ux = Math.cos(ang);
          uy = Math.sin(ang);
        }
        const m = f.mass[i];
        const push = PUSH * w * boost * m;
        ax += ux * push + p.vx * DRAG * w;
        ay += uy * push + p.vy * DRAG * w;
      }
    }
    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;
    const ex = x - f.hx[i];
    const ey = y - f.hy[i];
    if (!pushed && ex * ex + ey * ey < SETTLE_D2 && vx * vx + vy * vy < SETTLE_V2) {
      f.px[i] = f.hx[i];
      f.py[i] = f.hy[i];
      f.vx[i] = 0;
      f.vy[i] = 0;
      f.live[i] = 0;
      continue;
    }
    f.px[i] = x;
    f.py[i] = y;
    f.vx[i] = vx;
    f.vy[i] = vy;
    f.active[keep++] = i;
    const hx = f.hx[i];
    const hy = f.hy[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (hx < minX) minX = hx;
    if (hx > maxX) maxX = hx;
    if (hy < minY) minY = hy;
    if (hy > maxY) maxY = hy;
  }
  f.nActive = keep;
  f.minX = minX;
  f.minY = minY;
  f.maxX = maxX;
  f.maxY = maxY;
  return keep;
}
