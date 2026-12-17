/**
 * Pure helpers for the pen's output: turning the model's (x, y, down) triples into strokes, laying words out, fitting a name into
 * a box, and revealing it progressively by arc length. No model, no DOM, so they run under node's test runner.
 *
 * The decoding of triples into strokes follows `spans` and `strokes` in PenGPT's web/index.html
 * (https://github.com/greydanus/pengpt, Apache-2.0, Copyright 2026 Sam Greydanus).
 */

export type Pt = { x: number; y: number };
/** One pen-down run. Model units (a line is about 0.55 high), y down, baseline at 0. */
export type Stroke = Pt[];

/** [first, end) index pairs of the runs of points whose pen flag is down (the third value of each triple is 1). */
export function spans(p: ArrayLike<number>): [number, number][] {
  const out: [number, number][] = [];
  const n = Math.floor(p.length / 3);
  for (let i = 0, a = -1; i <= n; i++) {
    const down = i < n && p[3 * i + 2] === 1;
    if (down && a < 0) a = i;
    if (!down && a >= 0) {
      out.push([a, i]);
      a = -1;
    }
  }
  return out;
}

/** The decoded flat triples as strokes, shifted by (dx, dy). */
export function pointsToStrokes(p: ArrayLike<number>, dx = 0, dy = 0): Stroke[] {
  return spans(p).map(([a, b]) => Array.from({ length: b - a }, (_, i) => ({ x: p[3 * (a + i)] + dx, y: p[3 * (a + i) + 1] + dy })));
}

export type Bounds = { x0: number; y0: number; x1: number; y1: number };

export function boundsOf(strokes: Stroke[]): Bounds | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes)
    for (const q of s) {
      if (q.x < x0) x0 = q.x;
      if (q.x > x1) x1 = q.x;
      if (q.y < y0) y0 = q.y;
      if (q.y > y1) y1 = q.y;
    }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}

/**
 * Words (each already decoded to strokes) set on one line, left to right, with `gap` between them, the way pen.py's `layout` places
 * them: each word is moved so its left edge sits at the running x.
 */
export function layoutWords(words: Stroke[][], gap = 0.16): Stroke[] {
  const out: Stroke[] = [];
  let x = 0;
  for (const w of words) {
    const b = boundsOf(w);
    if (!b) continue;
    for (const s of w) out.push(s.map((q) => ({ x: q.x - b.x0 + x, y: q.y })));
    x += b.x1 - b.x0 + gap;
  }
  return out;
}

export type Fit = { scale: number; cx: number; cy: number; w: number; h: number };

/**
 * The scale that fits the strokes' bounding box inside `boxW` x `boxH` (either may be Infinity), and the box's centre in the
 * strokes' own units. `w` and `h` are the fitted size.
 */
export function fitStrokes(strokes: Stroke[], boxW: number, boxH: number): Fit | null {
  const b = boundsOf(strokes);
  if (!b) return null;
  const bw = Math.max(1e-6, b.x1 - b.x0);
  const bh = Math.max(1e-6, b.y1 - b.y0);
  const scale = Math.min(boxW / bw, boxH / bh);
  return { scale, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, w: bw * scale, h: bh * scale };
}

/** A stroke of no length (a dot) still takes this long to lay down, as a share of one line, so it reveals at its place in the order. */
const DOT = 0.03;

export function strokeLength(s: Stroke): number {
  let L = 0;
  for (let i = 1; i < s.length; i++) L += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
  return L;
}

/** The writing length of each stroke, and their sum. Pen lifts between strokes cost nothing. */
export function writingLengths(strokes: Stroke[]): { each: number[]; total: number } {
  const each = strokes.map((s) => Math.max(DOT, strokeLength(s)));
  return { each, total: each.reduce((a, b) => a + b, 0) };
}

/**
 * The strokes as written once a fraction `p` (0 to 1) of the total arc length has been laid down: whole strokes up to the
 * current one, and the current one cut part-way (its last point interpolated). A stroke only reached by p > 0 is included.
 */
export function revealStrokes(strokes: Stroke[], p: number): Stroke[] {
  const { each, total } = writingLengths(strokes);
  const target = Math.max(0, Math.min(1, p)) * total;
  const out: Stroke[] = [];
  let done = 0;
  for (let k = 0; k < strokes.length; k++) {
    const s = strokes[k];
    if (done >= target) break;
    const room = target - done;
    if (room >= each[k] - 1e-12) {
      out.push(s);
    } else {
      const cut: Stroke = [s[0]];
      let left = room;
      for (let i = 1; i < s.length && left > 0; i++) {
        const seg = Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
        if (seg <= left) {
          cut.push(s[i]);
          left -= seg;
        } else {
          const f = left / seg;
          cut.push({ x: s[i - 1].x + (s[i].x - s[i - 1].x) * f, y: s[i - 1].y + (s[i].y - s[i - 1].y) * f });
          left = 0;
        }
      }
      out.push(cut);
    }
    done += each[k];
  }
  return out;
}

/** A marker's slightly uneven line: a width multiplier (about 0.9 to 1.1) at arc length `s` in model units. Deterministic. */
/**
 * Chaikin corner cutting (each pass replaces every segment by points at 1/4 and 3/4), keeping both end points. It turns the
 * model's jagged polyline into a smooth, ink-like curve without moving the letter shapes (Dvija, 14 Dec: prettier writing).
 */
export function smoothStroke(s: Stroke, passes = 2): Stroke {
  let cur = s;
  for (let k = 0; k < passes && cur.length > 2; k++) {
    const out: Stroke = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i];
      const b = cur[i + 1];
      out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    out.push(cur[cur.length - 1]);
    cur = out;
  }
  return cur;
}

/** Pen pressure along one stroke, u from 0 (pen down) to 1 (lift): it lands and lifts lighter, full in between. */
export function strokeTaper(u: number): number {
  const e = Math.min(1, u / 0.12, (1 - u) / 0.18);
  const k = Math.max(0, e);
  return 0.55 + 0.45 * k * k * (3 - 2 * k);
}

export function inkWidth(s: number): number {
  return 1 + 0.07 * Math.sin(s * 9.3) + 0.045 * Math.sin(s * 23.7 + 1.3);
}

/**
 * What the pen can write. The model reads bytes and was trained on English handwriting, so keep to ASCII letters, space, hyphen,
 * apostrophe and full stop; anything else (accents, other scripts, emoji) goes to the font instead.
 */
export function canWrite(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t.length <= 24 && /^[A-Za-z][A-Za-z '.\-]*$/.test(t);
}
