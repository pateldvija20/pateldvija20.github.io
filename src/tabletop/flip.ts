/** The page turn: what the open book's leaf is doing right now, and its shape. Pure: no React, no three. */

export type Corner = "bottom" | "top";

/** The leaf, written by the section flip (useSectionFlip) and read by the book every frame. `t` runs 0..1 over the turn. */
export const flipState = {
  on: false,
  dir: 1 as 1 | -1,
  /** Raw time through the turn, 0..1 (what gsap tweens, linearly). Everything below is derived from it by `turnT` and `settleLift`. */
  r: 0,
  /** How far the leaf has travelled, 0..1: the raw time put through the paper's ease (quick lift, slow fall). Reaches 1 when the leaf is down. */
  t: 0,
  /** The settle after the leaf lands, in radians (0 outside the settle at the end): the free edge lifts a hair off the page and drops again. */
  lift: 0,
  /** Which outer corner the leaf turns from (the one clicked; the bottom for keys and nav), and how far that corner had already been peeled by the hover (shares of the page width, inward along x and along y). */
  corner: "bottom" as Corner,
  peelA: 0.03,
  peelB: 0.03,
  /** The project slug ("" for none) on the pages being turned away from and to; written with `on` by the section flip. */
  fromSlug: "",
  toSlug: "",
  /** performance.now() when the last turn ended (0 before any). A section's drawn pages stay a moment after, until the HTML's own fade-in has finished. */
  endedAt: 0,
  /** Frames the leaf has been drawn since the turn began (0 at its start): the hover peel stays up until the leaf has drawn its first frames. */
  leafFrames: 0,
  /**
   * A corner being dragged (views/PageTurn), as shares of the page width in the leaf frame (null when none is): the leaf follows it live.
   * `fin` (0..1, already eased) is how far the release has carried it on from there, to the landed leaf (`finCommit`) or back to flat.
   */
  pull: null as { x: number; y: number } | null,
  fin: 0,
  finCommit: true,
};

/** How long after a turn ends the drawn section pages stay under the real HTML (its fade-in is 90 ms), ms. */
export const ART_HOLD_MS = 140;

/** How long a turn takes, ms: the lift, the fall and the settle. */
export const FLIP_MS = 1060;

/** Raw time (0..1) the paper waits before it lifts (the old page's HTML fades away under it first), and the raw time it is down. */
export const HOLD_R = 0.05;
export const LAND_R = 0.9;

/** A cubic-bezier easing like CSS's: control points (x1, y1) and (x2, y2), from (0, 0) to (1, 1). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const bx = (u: number) => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const by = (u: number) => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      if (bx(mid) < x) lo = mid;
      else hi = mid;
    }
    return by((lo + hi) / 2);
  };
}

/** The paper's ease: it starts from rest and is quickly up (half way round by about a third of the flight), then the air cushions its fall onto the other page. */
const FLIGHT = cubicBezier(0.42, 0.04, 0.2, 1);
export const flightEase = FLIGHT;

/** How far the leaf has travelled (0..1) at raw time `r` (0..1): still while it is held, in flight until it is down, then 1. */
export function turnT(r: number): number {
  if (r <= HOLD_R) return 0;
  return FLIGHT(Math.min(1, (r - HOLD_R) / (LAND_R - HOLD_R)));
}

/** How far the free edge rebounds off the page, radians, at its peak. */
export const SETTLE_LIFT = 0.05;

/** The rebound after the leaf lands: the free edge lifts a hair and drops again, over the last of the turn. 0 before it lands and at the end. */
export function settleLift(r: number): number {
  if (r <= LAND_R) return 0;
  const u = Math.min(1, (r - LAND_R) / (1 - LAND_R));
  return SETTLE_LIFT * Math.sin(Math.PI * Math.pow(u, 0.6)) * (1 - u);
}

/**
 * The leaf's progress (`turnT`) at which the page it is landing on takes its new content, hidden under the leaf. The folded leaf
 * covers the far page as its fold swings round (the corner leads, so the last of it is a thin wedge at the outer edge): the swap waits
 * until the flap covers nearly all of that page (checked in the tests).
 */
export const SWAP_T = 0.99;

/** The raw time fraction (0..1 of FLIP_MS) at which the turn's progress reaches `SWAP_T`. */
export const SWAP_RAW = (() => {
  let lo = HOLD_R;
  let hi = LAND_R;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (turnT(mid) < SWAP_T) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
})();

/**
 * Which case's page each part of the open book shows while a leaf turns from the page showing `from` to the one showing `to` (project
 * slugs, "" for a page with no drawn content). Turning forward the right page is uncovered as the leaf lifts, so it shows the new
 * page from the start, and the left page is covered by the leaf as it lands, so it keeps the old until the leaf is over it. Turning
 * back is the mirror. The leaf carries the real pages: forward its front is the old right page and its back the new left page; back
 * its front is the new right page and its back the old left page.
 */
export type TurnPages = { left: string; right: string; front: string; back: string };
export function turnPages(dir: 1 | -1, t: number, from: string, to: string): TurnPages {
  const landed = t >= SWAP_T;
  if (dir > 0) return { right: to, left: landed ? to : from, front: from, back: to };
  return { left: to, right: landed ? to : from, front: to, back: from };
}

/**
 * The leaf's overall angle about the spine, 0 (lying on the right page) to PI (lying on the left). Turning forward it goes 0 to PI;
 * turning back it starts on the left and comes over to the right.
 */
export function leafAngle(dir: 1 | -1, t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return Math.PI * (dir > 0 ? c : 1 - c);
}



/* ---------------------------------------------------------------------------------------------------------------------------
 * The fold. A page turns the way a real book's does (StPageFlip, turn.js): a corner of the page is picked up, and the paper
 * folds over a straight line.
 *
 * Everything is in the LEAF FRAME: the leaf is a W by H sheet, x from the spine outward (0 .. W), y up the page (0 .. H), whichever
 * page it is on. A leaf on the left page is the same sheet mirrored (the book mirrors it); a top corner is the bottom's mirrored
 * in y. The point being pulled is the corner's image C: the corner O (W, 0) is carried to C.
 *
 *   fold line   the perpendicular bisector of O and C (O goes to C by a mirror in that line)
 *   kept        the part of the sheet on C's side of the line: it stays where it is, on the spine side
 *   flap        the rest of the sheet, mirrored in the line: it lies over the kept part and past it, showing its BACK
 *   revealed    where the flap was: the page beneath shows there
 *
 * The sheet cannot stretch, so C is held within W of the spine's end at the corner (the bottom edge keeps its length), and the
 * spine's other end stays on the kept side. Held on the circle of radius W about that end, the fold always passes through it.
 * ------------------------------------------------------------------------------------------------------------------------- */

export type Pt = { x: number; y: number };

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const len = (a: Pt) => Math.hypot(a.x, a.y);
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** The sheet's corner that is pulled: (W, 0) at the bottom, (W, H) at the top. */
export const cornerPoint = (corner: Corner, W: number, H: number): Pt => ({ x: W, y: corner === "bottom" ? 0 : H });
/** The spine's end at that corner (the pivot C turns about), and its other end. */
export const spineEnd = (corner: Corner, H: number): Pt => ({ x: 0, y: corner === "bottom" ? 0 : H });
export const spineOther = (corner: Corner, H: number): Pt => ({ x: 0, y: corner === "bottom" ? H : 0 });

/**
 * Where C may be: no further from the spine's end at the corner than the page is wide, and no further from the spine's other end
 * than the corner was (it stays on the kept side), so the sheet never tears from the spine. Never on the corner itself.
 */
export function clampCorner(c: Pt, W: number, H: number, corner: Corner): Pt {
  const o = cornerPoint(corner, W, H);
  const pivot = spineEnd(corner, H);
  const other = spineOther(corner, H);
  const limit = (p: Pt, centre: Pt, radius: number): Pt => {
    const d = sub(p, centre);
    const l = len(d);
    return l > radius ? { x: centre.x + (d.x / l) * radius, y: centre.y + (d.y / l) * radius } : p;
  };
  let p = limit(c, pivot, W);
  p = limit(p, other, len(sub(o, other)));
  p = limit(p, pivot, W);
  const away = sub(p, o);
  if (len(away) < 1e-4 * W) return { x: o.x - 1e-4 * W, y: o.y + (corner === "bottom" ? 1 : -1) * 1e-4 * W };
  return p;
}

/** The corner pulled in from O by `a` of the width along x (toward the spine) and `b` of the width along y (up the page, into it). */
export function peelPoint(corner: Corner, W: number, H: number, a: number, b: number): Pt {
  const o = cornerPoint(corner, W, H);
  return clampCorner({ x: o.x - a * W, y: o.y + (corner === "bottom" ? 1 : -1) * b * W }, W, H, corner);
}

export type Fold = {
  corner: Corner;
  W: number;
  H: number;
  O: Pt;
  C: Pt;
  /** A point on the fold line (the middle of O and C), and its unit normal pointing from the line toward O (the flap's side). */
  M: Pt;
  n: Pt;
};

/** The fold for a corner carried to `c` (already clamped), or null when it has not moved. */
export function foldOf(c: Pt, W: number, H: number, corner: Corner): Fold | null {
  const O = cornerPoint(corner, W, H);
  const d = sub(O, c);
  const l = len(d);
  if (l < 1e-9) return null;
  return { corner, W, H, O, C: c, M: { x: (O.x + c.x) / 2, y: (O.y + c.y) / 2 }, n: { x: d.x / l, y: d.y / l } };
}

/** Signed distance of `p` from the fold line, positive on the flap's side (O's), negative on the kept side. */
export const foldSide = (f: Fold, p: Pt) => dot(f.n, sub(p, f.M));
/** `p` mirrored in the fold line. */
export function mirrorInFold(f: Fold, p: Pt): Pt {
  const s = foldSide(f, p);
  return { x: p.x - 2 * s * f.n.x, y: p.y - 2 * s * f.n.y };
}

/** A convex polygon cut to the half plane `side * foldSide >= 0` (Sutherland-Hodgman). */
function clipToSide(poly: Pt[], f: Fold, side: 1 | -1): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = side * foldSide(f, a);
    const db = side * foldSide(f, b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const k = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }
  }
  return out;
}

export const sheetRect = (W: number, H: number): Pt[] => [
  { x: 0, y: 0 },
  { x: W, y: 0 },
  { x: W, y: H },
  { x: 0, y: H },
];

export type FoldPolys = { kept: Pt[]; revealed: Pt[]; flap: Pt[] };

/** The three shapes of a fold: the kept sheet, the part of the sheet that has been lifted (where the page beneath shows), and that part mirrored (the flap, showing the back). */
export function foldPolys(f: Fold): FoldPolys {
  const rect = sheetRect(f.W, f.H);
  const kept = clipToSide(rect, f, -1);
  const revealed = clipToSide(rect, f, 1);
  return { kept, revealed, flap: revealed.map((p) => mirrorInFold(f, p)) };
}

export function polyArea(p: Pt[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return Math.abs(a) / 2;
}

/** `p` cut to the axis-aligned box. */
export function clipToBox(p: Pt[], x0: number, y0: number, x1: number, y1: number): Pt[] {
  const cut = (poly: Pt[], inside: (q: Pt) => number): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const da = inside(a);
      const db = inside(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const k = da / (da - db);
        out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
      }
    }
    return out;
  };
  let q = cut(p, (v) => v.x - x0);
  q = cut(q, (v) => x1 - v.x);
  q = cut(q, (v) => v.y - y0);
  return cut(q, (v) => y1 - v.y);
}

/** The roll radius of the fold's soft bend, as a share of the page width: the paper turns over a small cylinder, not a hard crease. */
export const ROLL = 0.11;
/** How far the leaf's flap is, at most, from the page it lies on, as a share of the width (twice the roll radius at full size). */
export const peelRoll = (W: number, c: Pt, o: Pt) => Math.min(ROLL * W, (0.8 * len(sub(o, c))) / Math.PI);

/**
 * The hover peel is a dog-ear: its size runs from PEEL_MIN of the page width (pointer at the very corner) to PEEL_MAX (pointer well in), and
 * its fold angle follows the pointer (ANGLE_BASE degrees on the corner's diagonal, tilting toward where it is, within ANGLE_SPAN degrees either way).
 */
export const PEEL_MIN = 0.045;
export const PEEL_MAX = 0.12;
export const ANGLE_SPAN = 12;
/** The fold's angle with the pointer on the corner's diagonal: a little flatter than 45 degrees, so the dog-ear is never a square. */
export const ANGLE_BASE = 40;

/** The legs `a`, `b` of the corner's pull (page widths, inward and up the page) for a pointer `su`, `sv` (0..1 each, 0 at the corner) in its corner square, `k` (0..1) of the way grown. */
export function peelLegs(su: number, sv: number, k: number): { a: number; b: number } {
  const reach = Math.min(1, Math.hypot(su, sv) / Math.SQRT2);
  const size = (PEEL_MIN + (PEEL_MAX - PEEL_MIN) * reach) * k;
  const aim = Math.atan2(sv, su) * (180 / Math.PI);
  const phi = ((ANGLE_BASE + Math.max(-ANGLE_SPAN, Math.min(ANGLE_SPAN, (aim - 45) * 0.6))) * Math.PI) / 180;
  const l = size * Math.SQRT2;
  return { a: l * Math.cos(phi), b: l * Math.sin(phi) };
}

/** A turn's starting peel when nothing was hovered (a key, the nav): a hair. */
export const START_PEEL = 0.03;

/**
 * How far past the page's top or bottom edge the flap of a tilted fold may swing before C is drawn back, as a share of the page height.
 * A tall page's flap, mirrored in a tilted line, would swing out past its edge; the rest of any overshoot is cut at the page's edge
 * (the leaf is clipped to the page's height, as StPageFlip and turn.js clip to the book).
 */
export const FLAP_SLACK = 0.12;

/** Whether the flap of the fold for `c` lies within the book: both pages' width, and up the page give or take `slack` of its height. */
export function flapInside(c: Pt, W: number, H: number, corner: Corner, slack = 0): boolean {
  const f = foldOf(c, W, H, corner);
  if (!f) return true;
  const sy = slack * H + 1e-6;
  for (const p of foldPolys(f).flap) {
    if (p.x < -W - 1e-6 || p.x > W + 1e-6 || p.y < -sy || p.y > H + sy) return false;
  }
  return true;
}

/**
 * C, drawn back toward the level of the corner (where the fold is a plain upright line, which always fits) just as far as it takes
 * for the flap to stay within the book. A tall page's flap would otherwise swing out past the top edge as the fold tilts.
 */
export function keepFlapInside(c: Pt, W: number, H: number, corner: Corner): Pt {
  if (flapInside(c, W, H, corner, FLAP_SLACK)) return c;
  const level: Pt = { x: c.x, y: cornerPoint(corner, W, H).y };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const p = { x: level.x + (c.x - level.x) * mid, y: level.y + (c.y - level.y) * mid };
    if (flapInside(p, W, H, corner, FLAP_SLACK)) lo = mid;
    else hi = mid;
  }
  return { x: level.x, y: level.y + (c.y - level.y) * lo };
}

/**
 * Where C is, and the roll radius, `t` (0..1, the eased progress) through a turn from `corner`. It starts where the hover left the
 * corner (peel `a`, `b`) and travels on the circle of radius W about the spine's end: from the outer corner, up past the
 * spine, down to the mirrored corner on the other page. `lift` (the settle, radians) holds C a hair short of landing.
 */
export function turnCorner(t: number, lift: number, W: number, H: number, corner: Corner, a: number, b: number): { c: Pt; r: number } {
  const u = Math.min(1, Math.max(0, t));
  const sg = corner === "bottom" ? 1 : -1;
  const pivot = spineEnd(corner, H);
  const x0 = W - a * W;
  const y0 = b * W;
  const R0 = Math.hypot(x0, y0);
  const th0 = Math.atan2(y0, x0);
  const theta = th0 + (Math.PI - th0) * u - lift * 0.5;
  const R = R0 + (W - R0) * smooth(0, 0.3, u);
  // The corner leads, but not by much: it rides lower than the circle, so the sheet reads as one stiff piece turning about the spine.
  const c = keepFlapInside(clampCorner({ x: pivot.x + R * Math.cos(theta), y: pivot.y + sg * R * Math.sin(theta) * RISE }, W, H, corner), W, H, corner);
  const O = cornerPoint(corner, W, H);
  // The bend relaxes as the leaf comes down, so it lies flat on the page it lands on.
  const r = peelRoll(W, c, O) * (1 - smooth(0.82, 1, u));
  return { c, r };
}

/** How high the leading corner rides, against the full circle about the spine's end (1): a stiff sheet's corner does not race ahead. */
export const RISE = 0.7;

/** The fraction of the far page (x < 0 in the leaf frame) the leaf's flap covers at progress `t`. */
export function farPageCover(t: number, W: number, H: number, corner: Corner = "bottom"): number {
  const { c } = turnCorner(t, 0, W, H, corner, START_PEEL, START_PEEL);
  const f = foldOf(c, W, H, corner);
  if (!f) return 0;
  return polyArea(clipToBox(foldPolys(f).flap, -W, 0, 0, H)) / (W * H);
}

/** The light, from above the page toward its upper left (a unit vector, x right, y up the page, z toward the camera). */
export const LIGHT = (() => {
  const v = [-0.46, 0.26, 0.85];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l] as const;
})();
/** The darkest a face gets (turned from the light), as a share of the page's own colour; and how much light the paper lets through to its far face. */
const AMBIENT = 0.76;
const TRANSMIT = 0.12;

/** How much a face turned like this catches the light: 1 flat to the camera, down to AMBIENT turned away, a little through the paper from the other side. */
export function shadeOf(nx: number, ny: number, nz: number): number {
  const d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
  const direct = Math.min(1, Math.max(0, d) / LIGHT[2]);
  const through = Math.min(1, Math.max(0, -d) / LIGHT[2]);
  return Math.min(1, AMBIENT + (1 - AMBIENT) * direct + TRANSMIT * through);
}

/** The sheet as a grid of vertices: `(FOLD_NX + 1) * (FOLD_NY + 1)`, row by row from the bottom, x from the spine out. */
export const FOLD_NX = 112;
export const FOLD_NY = 140;
const FW = FOLD_NX + 1;

/** The shadow the leaf casts, over both pages: leaf-frame x from -W to W, y from 0 to H. */
export const SHADOW_NX = 96;
export const SHADOW_NY = 56;
const SW = SHADOW_NX + 1;

export type FoldGrid = { x: Float32Array; y: Float32Array; z: Float32Array; front: Float32Array; back: Float32Array };
export type ShadowGrid = { x: Float32Array; y: Float32Array; a: Float32Array };

export function makeFoldGrid(): FoldGrid {
  const n = FW * (FOLD_NY + 1);
  return { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), front: new Float32Array(n), back: new Float32Array(n) };
}
export function makeShadowGrid(): ShadowGrid {
  const n = SW * (SHADOW_NY + 1);
  const g = { x: new Float32Array(n), y: new Float32Array(n), a: new Float32Array(n) };
  return g;
}

/** How far a point is inside the sheet (negative outside), as a soft 0..1 cover. */
function softCover(p: Pt, W: number, H: number, soft: number): number {
  const sd = Math.min(p.x, W - p.x, p.y, H - p.y);
  return smooth(-soft, soft, sd);
}

/** The shadow tuning: how dark the flap's shadow is on the page under it, and the strip of shadow beside the fold on the page it uncovers. */
export const SHADOW = { flap: 0.15, strip: 0.1, stripReach: 0.12, soft: 0.06, edge: 0.04 };
/** The flap's own shading near the fold: the dark gradient in it and the soft highlight a little way from it (shares of the width). */
export const FLAP_SHADE = { dark: 0.13, darkReach: 0.18, light: 0.05, lightAt: 0.22, lightWidth: 0.12 };

/** The shadow of the flap on whatever lies under the point `p` (leaf frame, flap `height` above it): 0..1. */
export function flapShadow(f: Fold, p: Pt, off: Pt): number {
  const q = { x: p.x - off.x, y: p.y - off.y };
  const s = foldSide(f, q);
  if (s >= 0) return 0;
  const cover = softCover(mirrorInFold(f, q), f.W, f.H, SHADOW.soft * f.W);
  // Darker near the fold, where the flap is nearest the page.
  return cover * (0.55 + 0.45 * Math.exp(s / (0.2 * f.W))) * smooth(0, SHADOW.edge * f.W, -s);
}

/**
 * The leaf at fold `c`, bent over a roll of radius `r`, as a grid: positions in the leaf frame (z toward the camera) and the
 * shade of each face (1 = the page's own colour). The sheet keeps its length everywhere: a point `q` past the start of the roll
 * (a quarter turn before the fold line) goes round a cylinder of radius `r`, then lies mirrored, `2r` above the kept sheet.
 * `dir` is only for the light: 1 for the leaf on the right page, -1 on the left (the book mirrors the geometry).
 */
export function foldGrid(c: Pt, r: number, W: number, H: number, corner: Corner, dir: 1 | -1, out?: FoldGrid, shaded = true): FoldGrid {
  const g = out ?? makeFoldGrid();
  const f = foldOf(c, W, H, corner);
  const rr = Math.max(r, 1e-6);
  const a0 = -(Math.PI * rr) / 2;
  const height = 2 * rr;
  const off = { x: dir * 0.54 * Math.max(height, 0.03 * W), y: -0.31 * Math.max(height, 0.03 * W) };
  for (let j = 0; j <= FOLD_NY; j++) {
    for (let i = 0; i <= FOLD_NX; i++) {
      const k = j * FW + i;
      const px = (i / FOLD_NX) * W;
      const py = (j / FOLD_NY) * H;
      let x = px;
      let y = py;
      let z = 0;
      let nx = 0;
      let ny = 0;
      let nz = 1;
      let dark = 1;
      let lit = 1;
      if (f) {
        const s = foldSide(f, { x: px, y: py });
        const q = s - a0;
        if (q > 0 && q <= Math.PI * rr) {
          const phi = q / rr;
          const sp = a0 + rr * Math.sin(phi);
          x = px + f.n.x * (sp - s);
          y = py + f.n.y * (sp - s);
          z = rr * (1 - Math.cos(phi));
          nx = -Math.sin(phi) * f.n.x;
          ny = -Math.sin(phi) * f.n.y;
          nz = Math.cos(phi);
        } else if (q > Math.PI * rr) {
          x = px - 2 * s * f.n.x;
          y = py - 2 * s * f.n.y;
          z = height;
          nz = -1;
          // The flap's back: dark where it leaves the fold, a soft highlight a little further on.
          const d = Math.max(0, s) / W;
          if (shaded) dark = 1 - FLAP_SHADE.dark * Math.exp(-d / FLAP_SHADE.darkReach);
          if (shaded) lit = 1 + FLAP_SHADE.light * Math.exp(-(((d - FLAP_SHADE.lightAt) / FLAP_SHADE.lightWidth) ** 2));
        } else {
          // The kept sheet: the flap's shadow falls on it.
          if (shaded) dark = 1 - SHADOW.flap * flapShadow(f, { x: px, y: py }, off);
        }
      }
      g.x[k] = x;
      g.y[k] = y;
      g.z[k] = z;
      g.front[k] = shadeOf(dir * nx, ny, nz) * dark;
      g.back[k] = shadeOf(-dir * nx, -ny, -nz) * dark * lit;
    }
  }
  return g;
}

/** The shadow's alpha (0..1) at leaf-frame point `p`: a strip beside the fold on the page it uncovers, and the flap's cast shadow. The fragment shader (scene/foldShadow) is this, per pixel. */
export function shadowAlphaAt(f: Fold, p: Pt, off: Pt): number {
  const s = foldSide(f, p);
  const strip = SHADOW.strip * Math.exp(-Math.max(0, s) / (SHADOW.stripReach * f.W)) * softCover(p, f.W, f.H, SHADOW.soft * f.W);
  const cast = SHADOW.flap * flapShadow(f, p, off);
  return 1 - (1 - strip) * (1 - cast);
}

/** The shadow the leaf casts on the pages: x (leaf frame) from -W to W, y from 0 to H, `a` the shadow's darkness 0..1 at each vertex. */
export function shadowGrid(c: Pt, r: number, W: number, H: number, corner: Corner, dir: 1 | -1, out?: ShadowGrid): ShadowGrid {
  const g = out ?? makeShadowGrid();
  const f = foldOf(c, W, H, corner);
  const height = Math.max(2 * r, 0.03 * W);
  const off = { x: dir * 0.54 * height, y: -0.31 * height };
  for (let j = 0; j <= SHADOW_NY; j++) {
    for (let i = 0; i <= SHADOW_NX; i++) {
      const k = j * SW + i;
      const p = { x: (i / SHADOW_NX) * 2 * W - W, y: (j / SHADOW_NY) * H };
      g.x[k] = p.x;
      g.y[k] = p.y;
      const a = f ? shadowAlphaAt(f, p, off) : 0;
      g.a[k] = a;
    }
  }
  return g;
}

/**
 * Which corner the next turn starts from. A corner of the page edge (views/PageTurn) says so just before it asks for the turn, with how
 * far the hover had peeled it; the turn takes that if it is fresh and otherwise goes from the bottom corner with a hair of a peel
 * (a key, the nav, the browser's Back).
 */
const request = { corner: "bottom" as Corner, a: START_PEEL, b: START_PEEL, at: -1e9 };
export const TURN_REQUEST_MS = 400;
export function requestTurn(corner: Corner, a: number, b: number, now: number) {
  request.corner = corner;
  request.a = Math.max(START_PEEL, a);
  request.b = Math.max(START_PEEL, b);
  request.at = now;
}
export function takeTurnRequest(now: number): { corner: Corner; a: number; b: number } {
  const fresh = now - request.at <= TURN_REQUEST_MS;
  request.at = -1e9;
  return fresh ? { corner: request.corner, a: request.a, b: request.b } : { corner: "bottom", a: START_PEEL, b: START_PEEL };
}


/* ---------------------------------------------------------------------------------------------------------------------------
 * Turning by dragging the corner (views/PageTurn): the leaf follows the pointer (C = the pointer, clamped), and on release it either
 * finishes the turn from where it is or falls back.
 * ------------------------------------------------------------------------------------------------------------------------- */

/** A flick toward the spine at least this fast (page widths per second) finishes the turn from wherever it is, so long as the corner is over the page's middle. */
export const FLICK_SPEED = 1.2;
/** The corner must have come at least this far in from the page's edge (share of the width) for a flick to count. */
export const FLICK_MIN_PULL = 0.2;

/**
 * Whether a released drag finishes the turn. `c` is the dragged corner in the leaf frame (x from the spine out), `vx` its speed along x in page
 * widths per second (negative toward the spine). Past the spine: it turns, unless it was flung back out. Short of it: only a quick flick toward the spine turns it.
 */
export function dragVerdict(c: Pt, vx: number, W: number): "commit" | "cancel" {
  if (c.x <= 0) return vx >= FLICK_SPEED ? "cancel" : "commit";
  if (vx <= -FLICK_SPEED && c.x <= W * (1 - FLICK_MIN_PULL)) return "commit";
  return "cancel";
}

/** How far through a turn a dragged corner is (0..1), as the angle it has swung about the spine's end: what the pages' art follows. */
export function dragProgress(c: Pt, H: number, corner: Corner): number {
  const pivot = spineEnd(corner, H);
  const sg = corner === "bottom" ? 1 : -1;
  const th = Math.atan2(sg * (c.y - pivot.y) + 0, c.x - pivot.x);
  return Math.min(0.98, Math.max(0, th / Math.PI));
}

/**
 * The leaf for a dragged corner `from` (leaf frame), `fin` (0..1) of the way through its release: it swings about the spine's end to the landed
 * leaf (`commit`) or back to a hair of a peel, and the roll relaxes as it lands. With `fin` 0 it is the dragged corner itself.
 */
export function dragPose(from: Pt, commit: boolean, fin: number, W: number, H: number, corner: Corner): { c: Pt; r: number } {
  const O = cornerPoint(corner, W, H);
  const pivot = spineEnd(corner, H);
  const sg = corner === "bottom" ? 1 : -1;
  const goal = commit ? turnCorner(1, 0, W, H, corner, START_PEEL, START_PEEL).c : peelPoint(corner, W, H, START_PEEL, START_PEEL);
  const polar = (p: Pt) => ({ R: Math.hypot(p.x - pivot.x, p.y - pivot.y), th: Math.max(0, Math.atan2(sg * (p.y - pivot.y) + 0, p.x - pivot.x)) });
  const a = polar(from);
  const b = polar(goal);
  const th = a.th + (b.th - a.th) * fin;
  const R = a.R + (b.R - a.R) * fin;
  const c = fin <= 0 ? clampCorner(from, W, H, corner) : keepFlapInside(clampCorner({ x: pivot.x + R * Math.cos(th), y: pivot.y + sg * R * Math.sin(th) }, W, H, corner), W, H, corner);
  return { c, r: peelRoll(W, c, O) * (commit ? 1 - smooth(0.82, 1, fin) : 1) };
}
