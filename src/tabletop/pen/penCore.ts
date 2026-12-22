/**
 * PenGPT's handwriting model, in TypeScript: the npz reader, the int8 matvec (plain JS, with an optional WebAssembly SIMD kernel),
 * the sampler, and the decoding of ScribeTokens into smooth curves.
 *
 * Ported from the handwriting path of web/index.html (itself a plain-JS port of inference/pen.py) in
 * https://github.com/greydanus/pengpt, Apache-2.0, Copyright 2026 Sam Greydanus. See public/pen/LICENSE-pengpt.txt.
 * The maths is the same; drawing, sketch and typed-word models, guidance and hints are left out (the hand model uses none).
 *
 * No DOM here: it runs in a Web Worker (penWorker.ts) and under node's test runner.
 */

import { layoutWords, pointsToStrokes, type Stroke } from "./penStrokes.ts";

const DIRECTIONS: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DOWN = 8, UP = 9, N_BASE = 10, EPS = 1.1920929e-7, FORMAT = 2;

type Typed = Int8Array | Uint8Array | Int16Array | Int32Array | Float32Array | Float64Array;
type Arr = { data: any; shape: number[] };
const TYPES: Record<string, new (b: ArrayBuffer) => Typed | BigInt64Array> = {
  "|i1": Int8Array, "|u1": Uint8Array, "<i2": Int16Array, "<i4": Int32Array, "<i8": BigInt64Array, "<f4": Float32Array, "<f8": Float64Array,
};

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function npy(b: Uint8Array): Arr {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const start = b[6] === 1 ? 10 : 12;
  const n = b[6] === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const head = new TextDecoder().decode(b.subarray(start, start + n));
  const descr = head.match(/'descr': '([^']+)'/)![1];
  const shape = head.match(/'shape': \(([^)]*)\)/)![1].split(",").map((s) => s.trim()).filter(Boolean).map(Number);
  const raw = b.slice(start + n).buffer as ArrayBuffer;
  if (descr[1] === "U") {
    const k = +descr.slice(2), u = new Uint32Array(raw), data: string[] = [];
    for (let i = 0; i < u.length; i += k) data.push(String.fromCodePoint(...Array.from(u.subarray(i, i + k)).filter((c) => c)));
    return { data, shape };
  }
  const data = new TYPES[descr](raw);
  return { data: descr === "<i8" ? Int32Array.from(data as BigInt64Array, Number) : data, shape };
}

/** Reads the arrays out of an .npz (a zip of .npy files, stored or deflated). */
export async function npz(buffer: ArrayBuffer): Promise<Record<string, Arr>> {
  const b = new Uint8Array(buffer), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = b.length - 22;
  while (v.getUint32(end, true) !== 0x06054b50) end--;
  const count = v.getUint16(end + 10, true), at = v.getUint32(end + 16, true);
  const out: Record<string, Arr> = {};
  for (let p = at, i = 0; i < count; i++) {
    const lens = [28, 30, 32].map((o) => v.getUint16(p + o, true));
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + lens[0])).replace(/\.npy$/, "");
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), local = v.getUint32(p + 42, true);
    const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const body = b.subarray(from, from + size);
    out[name.split("/").pop()!] = npy(method ? await inflate(body) : body);
    p += 46 + lens[0] + lens[1] + lens[2];
  }
  return out;
}

/** An int8 matrix with one scale per row. After `accelerate` its weights live in WebAssembly memory (`p`, `sp`) and `q` is gone. */
type Mat = { q?: Int8Array; s: Float32Array; r: number; c: number; p?: number; sp?: number };

function matvecJS(W: Mat, x: Float32Array, out = new Float32Array(W.r)): Float32Array {
  const { q, s, r, c } = W, c4 = c & ~3;
  for (let i = 0, o = 0; i < r; i++, o += c) {
    let a = 0, b = 0, d = 0, e = 0, j = 0;
    for (; j < c4; j += 4) {
      a += q![o + j] * x[j];
      b += q![o + j + 1] * x[j + 1];
      d += q![o + j + 2] * x[j + 2];
      e += q![o + j + 3] * x[j + 3];
    }
    for (; j < c; j++) a += q![o + j] * x[j];
    out[i] = (a + b + d + e) * s[i];
  }
  return out;
}

const MATVEC = "AGFzbQEAAAABCgFgBn9/f39/fwADAgEABQMBAAEHEwIGbWVtb3J5AgAGbWF0dmVjAAAKoQIBngIDBH8DewF9IAVBeHEhCAJAA0AgBiAETw0B/QwAAAAAAAAAAAAAAAAAAAAAIQr9DAAAAAAAAAAAAAAAAAAAAAAhC0EAIQcCQANAIAcgCE8NASAAIAdq/QEDACEMIAIgB0ECdGohCSAKIAz9pwH9+gEgCf0ABAD95gH95AEhCiALIAz9qAH9+gEgCf0ABBD95gH95AEhCyAHQQhqIQcMAAsLIAogC/3kASEKIAr9HwAgCv0fAZIgCv0fAiAK/R8DkpIhDQJAA0AgByAFTw0BIA0gACAHaiwAALIgAiAHQQJ0aioCAJSSIQ0gB0EBaiEHDAALCyADIAZBAnRqIA0gASAGQQJ0aioCAJQ4AgAgACAFaiEAIAZBAWohBgwACwsL";
const X = 0, OUT = 1 << 15;
type Simd = { memory: WebAssembly.Memory; matvec: (w: number, s: number, x: number, out: number, r: number, c: number) => void };
let simd: Simd | null = null;

let matvec: (W: Mat, x: Float32Array) => Float32Array = (W, x) => matvecJS(W, x);

/** Moves the weights into a WebAssembly SIMD kernel's memory. Same numbers, about three times faster. Falls back silently. */
async function accelerate(pen: Pen): Promise<void> {
  try {
    simd = simd || ((await WebAssembly.instantiate(Uint8Array.from(atob(MATVEC), (c) => c.charCodeAt(0)))).instance.exports as unknown as Simd);
    const mats = Object.values(pen.w).filter((W): W is Mat => !ArrayBuffer.isView(W) && !!(W as Mat).q);
    const need = mats.reduce((n, W) => n + W.q!.length + 4 * W.r + 8, 0);
    let p = simd.memory.buffer.byteLength;
    simd.memory.grow(Math.ceil(need / 65536));
    const bytes = new Int8Array(simd.memory.buffer), floats = new Float32Array(simd.memory.buffer);
    for (const W of mats) {
      bytes.set(W.q!, (W.p = p));
      floats.set(W.s, (W.sp = (p + W.q!.length + 3) & ~3) >> 2);
      p = W.sp + 4 * W.r;
      delete W.q;
    }
    const k = simd;
    matvec = (W, x) => {
      if (W.p === undefined) return matvecJS(W, x);
      const f = new Float32Array(k.memory.buffer);
      f.set(x, X);
      k.matvec(W.p, W.sp!, X, OUT, W.r, W.c);
      return f.slice(OUT >> 2, (OUT >> 2) + W.r);
    };
    pen.fast = true;
  } catch {
    /* plain JS */
  }
}

function row(W: Mat, i: number): Float32Array {
  const q = W.q ? W.q.subarray(i * W.c, (i + 1) * W.c) : new Int8Array(simd!.memory.buffer, W.p! + i * W.c, W.c);
  const out = new Float32Array(W.c);
  for (let j = 0; j < W.c; j++) out[j] = q[j] * W.s[i];
  return out;
}

function rms(x: Float32Array, from = 0, n = x.length - from): Float32Array {
  let ss = 0;
  for (let i = from; i < from + n; i++) ss += x[i] * x[i];
  const k = 1 / Math.sqrt(ss / n + EPS), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = x[from + i] * k;
  return out;
}

function headnorm(x: Float32Array, weight: Float32Array, H: number): Float32Array {
  const hd = weight.length;
  for (let h = 0; h < H; h++) {
    let ss = 0;
    for (let d = 0; d < hd; d++) ss += x[h * hd + d] ** 2;
    const k = 1 / Math.sqrt(ss / hd + EPS);
    for (let d = 0; d < hd; d++) x[h * hd + d] *= k * weight[d];
  }
  return x;
}

function rotate(x: Float32Array, cos: Float32Array, sin: Float32Array, H: number) {
  const half = cos.length;
  for (let h = 0; h < H; h++) {
    for (let d = 0, o = 2 * h * half; d < half; d++) {
      const a = x[o + d], b = x[o + d + half];
      x[o + d] = a * cos[d] + b * sin[d];
      x[o + d + half] = b * cos[d] - a * sin[d];
    }
  }
}

function attend(q: Float32Array, K: Float32Array, V: Float32Array, n: number, H: number): Float32Array {
  const C = q.length, hd = C / H, out = new Float32Array(C), p = new Float32Array(n), scale = hd ** -0.5;
  for (let h = 0; h < H; h++) {
    const o = h * hd;
    let top = -Infinity, total = 0;
    for (let j = 0; j < n; j++) {
      let a = 0;
      for (let d = 0, at = j * C + o; d < hd; d++) a += K[at + d] * q[o + d];
      p[j] = a * scale;
      top = Math.max(top, p[j]);
    }
    for (let j = 0; j < n; j++) total += p[j] = Math.exp(p[j] - top);
    for (let j = 0; j < n; j++) {
      const w = p[j] / total;
      for (let d = 0, at = j * C + o; d < hd; d++) out[o + d] += w * V[at + d];
    }
  }
  return out;
}

function add(x: Float32Array, y: Float32Array) {
  for (let i = 0; i < x.length; i++) x[i] += y[i];
}

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ----- Decoding: tokens to smooth curves (corners, Chaikin cuts, resampling) -----

type V2 = [number, number];

function corners(s: V2[], tol: number): V2[] {
  const keep = new Set([0, s.length - 1]), todo: [number, number][] = [[0, s.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop()!, dx = s[j][0] - s[i][0], dy = s[j][1] - s[i][1], L2 = dx * dx + dy * dy;
    let far = tol, at = -1;
    for (let k = i + 1; k < j; k++) {
      const px = s[k][0] - s[i][0], py = s[k][1] - s[i][1], t = L2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / L2)) : 0;
      const ex = px - t * dx, ey = py - t * dy, d = Math.sqrt(ex * ex + ey * ey);
      if (d > far) [far, at] = [d, k];
    }
    if (at >= 0) {
      todo.push([i, at], [at, j]);
      keep.add(at);
    }
  }
  return [...keep].sort((a, b) => a - b).map((k) => s[k]);
}

function chaikin(c: V2[], closed = false, times = 4): V2[] {
  for (let n = 0; n < times && c.length > 2; n++) {
    const cut: V2[] = [], edges = closed ? c.length : c.length - 1;
    for (let i = 0; i < edges; i++) {
      const a = c[i], b = c[(i + 1) % c.length];
      cut.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    if (!closed) [cut[0], cut[cut.length - 1]] = [c[0], c[c.length - 1]];
    c = cut;
  }
  return closed ? [...c, c[0]] : c;
}

function lengths(c: V2[]): number[] {
  const L = [0];
  for (let i = 1; i < c.length; i++) {
    const dx = c[i][0] - c[i - 1][0], dy = c[i][1] - c[i - 1][1];
    L.push(L[i - 1] + Math.sqrt(dx * dx + dy * dy));
  }
  return L;
}

function resample(c: V2[], n: number): V2[] {
  const L = lengths(c), out: V2[] = [];
  for (let k = 0, i = 0; k <= n; k++) {
    const t = (L[L.length - 1] * k) / n;
    while (i < c.length - 2 && L[i + 1] < t) i++;
    const span = L[i + 1] - L[i], f = span > 0 ? Math.min(1, (t - L[i]) / span) : 0;
    out.push([c[i][0] + f * (c[i + 1][0] - c[i][0]), c[i][1] + f * (c[i + 1][1] - c[i][1])]);
  }
  return out;
}

/** One pen-down run of grid-snapped points as a smooth curve with the same number of points: corners kept, the rest rounded. */
export function curve(s: V2[], grid: number): V2[] {
  const u = s.filter((q, i) => !i || q[0] !== s[i - 1][0] || q[1] !== s[i - 1][1]);
  if (!grid || u.length < 3) return s;
  const c = corners(u, grid / 2), m = c.length, by = (a: V2, b: V2): V2 => [b[0] - a[0], b[1] - a[1]];
  const sharp = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1] <= -0.5 * Math.sqrt((a[0] * a[0] + a[1] * a[1]) * (b[0] * b[0] + b[1] * b[1]));
  const cuts = [0];
  for (let k = 1; k < m - 1; k++) if (sharp(by(c[k - 1], c[k]), by(c[k], c[k + 1]))) cuts.push(k);
  cuts.push(m - 1);
  const gap = by(c[0], c[m - 1]);
  const loop = m > 4 && cuts.length === 2 && Math.sqrt(gap[0] * gap[0] + gap[1] * gap[1]) < grid && !sharp(by(c[m - 2], c[0]), by(c[0], c[1]));
  const pieces = loop ? [chaikin(c.slice(0, -1), true)] : cuts.slice(1).map((k, i) => chaikin(c.slice(cuts[i], k + 1)));
  const ends: number[] = [];
  for (const q of pieces) ends.push((ends[ends.length - 1] || 0) + lengths(q)[q.length - 1]);
  const total = ends[ends.length - 1];
  if (!total) return s;
  const n = ends.map((e, i) => Math.max(1, Math.floor((e / total) * (s.length - 1) + 0.5) - (i ? Math.floor((ends[i - 1] / total) * (s.length - 1) + 0.5) : 0)));
  while (n.reduce((a, b) => a + b) > s.length - 1) n[n.indexOf(Math.max(...n))]--;
  return pieces.flatMap((q, i) => resample(q, n[i]).slice(i ? 1 : 0));
}

// ----- The model -----

type Cross = { K: Float32Array; V: Float32Array; n: number };

export class Pen {
  fast = false;
  w: Record<string, Mat | Float32Array> = {};
  writers!: string[];
  readonly layers: Record<string, Mat & Float32Array>[];
  readonly paths: V2[][];
  readonly deltas: V2[];
  readonly PAD!: number; readonly END!: number; readonly WORD!: number; readonly BOS!: number;
  readonly C: number; readonly hd: number;
  readonly freq: Float32Array; readonly inv: Float32Array;
  readonly n_head!: number; readonly n_layer!: number; readonly bands!: number; readonly block_size!: number;
  readonly max_seq_length!: number; readonly max_text_length!: number; readonly text_end!: boolean; readonly grid!: number;
  readonly pen_rotary!: boolean; readonly vector!: string | number; readonly hint!: number; readonly label_drop!: number;

  /** Reads hand.npz's bytes, then moves the weights into the WebAssembly kernel when the browser has one. */
  static async load(buffer: ArrayBuffer): Promise<Pen> {
    const pen = new Pen(await npz(buffer));
    await accelerate(pen);
    return pen;
  }

  constructor(z: Record<string, Arr>) {
    Object.assign(this, { pen_rotary: false, label_drop: 0, hint: 0, format: 1, vector: 0 }, JSON.parse(z.meta.data[0]));
    if ((this as unknown as { format: number }).format > FORMAT) throw new Error("this model is in a newer format than this reader");
    if (this.vector || this.hint || this.label_drop || this.pen_rotary) throw new Error("only the plain handwriting model is supported");
    const w = this.w;
    for (const [k, a] of Object.entries(z)) {
      if (["meta", "merges", "writers"].includes(k) || k.endsWith(".scale")) continue;
      w[k] = a.shape.length === 2 ? { q: a.data, s: z[k + ".scale"].data, r: a.shape[0], c: a.shape[1] } : a.data;
    }
    this.writers = z.writers.data;
    const m: Int32Array = z.merges.data, n = N_BASE + m.length / 3;
    Object.assign(this, { PAD: n, END: n + 1, WORD: n + 2, BOS: n + 3 });
    const raw: V2[][] = Array.from({ length: n + 4 }, (_, i) => (i < 8 ? [DIRECTIONS[i]] : []));
    for (let i = 0; i < m.length; i += 3) raw[m[i + 2]] = raw[m[i]].concat(raw[m[i + 1]]);
    this.paths = raw.map((path) => {
      let x = 0, y = 0;
      return path.map(([dx, dy]) => [(x += dx), (y += dy)] as V2);
    });
    this.deltas = this.paths.map((p) => (p.length ? p[p.length - 1] : ([0, 0] as V2)));
    this.C = (w["tok_emb.weight"] as Mat).c;
    const hd = (this.hd = this.C / this.n_head), half = hd / 2;
    this.freq = Float32Array.from({ length: this.bands }, (_, k) => Math.PI / 2 ** (k + 1));
    this.inv = Float32Array.from({ length: half }, (_, d) => 10000 ** -((2 * d) / hd));
    this.layers = Array.from({ length: this.n_layer }, (_, i) =>
      Object.fromEntries(
        ["attn.q", "attn.kv", "attn.proj", "attn.q_norm", "attn.k_norm", "cross_attn.q", "cross_attn.kv", "cross_attn.proj", "cross_attn.q_norm", "cross_attn.k_norm", "fc", "fc_out"].map((k) => [k, w[`blocks.${i}.${k}.weight`]]),
      ),
    ) as Record<string, Mat & Float32Array>[];
  }

  private mat(name: string): Mat {
    return this.w[name] as Mat;
  }

  private rotary(t: number): [Float32Array, Float32Array] {
    const half = this.hd / 2, cos = new Float32Array(half), sin = new Float32Array(half);
    for (let d = 0; d < half; d++) {
      const a = t * this.inv[d];
      cos[d] = Math.cos(a);
      sin[d] = Math.sin(a);
    }
    return [cos, sin];
  }

  /** The model's reading of the text (as bytes, plus an end mark) and the writer, as keys and values for every layer's cross attention. */
  private context(text: string, v: Float32Array): Cross[] {
    const C = this.C, H = this.n_head, rows: Float32Array[] = [rms(v)];
    const ids = [...new TextEncoder().encode(text)].map((b) => b + 1).slice(0, this.max_text_length);
    if (this.text_end) ids.push(257);
    ids.forEach((id, k) => {
      const e = row(this.mat("ctx_emb.weight"), id);
      add(e, row(this.mat("ctx_pos_emb.weight"), k));
      rows.push(rms(e));
    });
    return this.layers.map((L) => {
      const K = new Float32Array(rows.length * C), V = new Float32Array(rows.length * C);
      rows.forEach((c, j) => {
        const kv = matvec(L["cross_attn.kv"], c);
        K.set(headnorm(kv.subarray(0, C), L["cross_attn.k_norm"], H), j * C);
        V.set(kv.subarray(C), j * C);
      });
      return { K, V, n: rows.length };
    });
  }

  /** The token stream for `text` in writer `writer`. `prefix` is the tokens of earlier words, for the same hand's rhythm. */
  *raw(text: string, writer = "", prefix: number[][] = [], temperature = 0, topK: number | null = null, rng: () => number = Math.random): Generator<number> {
    const w = this.w, C = this.C, H = this.n_head;
    const at = this.writers.indexOf(writer);
    const v = row(this.mat("writer_emb.weight"), at < 0 ? 0 : at);
    const seq = [this.BOS, ...prefix.flatMap((word) => [...word, this.WORD, this.WORD])], given = seq.length;
    const n = Math.min(this.max_seq_length, this.block_size);
    const K = this.layers.map(() => new Float32Array(n * C)), V = this.layers.map(() => new Float32Array(n * C));
    const cross = this.context(text, v);
    const feats = new Float32Array(4 * this.bands);
    let px = 0, py = 0;
    for (let t = 0; t < n - 1; t++) {
      px += this.deltas[seq[t]][0];
      py += this.deltas[seq[t]][1];
      const e = row(this.mat("tok_emb.weight"), seq[t]);
      if (this.bands) {
        for (let k = 0, B = this.bands; k < B; k++) {
          feats[k] = Math.sin(px * this.freq[k]);
          feats[B + k] = Math.cos(px * this.freq[k]);
          feats[2 * B + k] = Math.sin(py * this.freq[k]);
          feats[3 * B + k] = Math.cos(py * this.freq[k]);
        }
        add(e, matvec(this.mat("pen_pos_proj.weight"), feats));
      }
      const x0 = rms(e), [cos, sin] = this.rotary(t), x = x0.slice();
      this.layers.forEach((L, i) => {
        const a0 = (w["resid_scale"] as Float32Array)[i], b0 = (w["x0_scale"] as Float32Array)[i];
        for (let d = 0; d < C; d++) x[d] = a0 * x[d] + b0 * x0[d];
        const a = rms(x), kv = matvec(L["attn.kv"], a);
        const q = headnorm(matvec(L["attn.q"], a), L["attn.q_norm"], H), k = headnorm(kv.subarray(0, C), L["attn.k_norm"], H);
        rotate(q, cos, sin, H);
        rotate(k, cos, sin, H);
        K[i].set(k, t * C);
        V[i].set(kv.subarray(C), t * C);
        add(x, matvec(L["attn.proj"], attend(q, K[i], V[i], t + 1, H)));
        const cq = headnorm(matvec(L["cross_attn.q"], rms(x)), L["cross_attn.q_norm"], H), told = cross[i];
        add(x, matvec(L["cross_attn.proj"], attend(cq, told.K, told.V, told.n, H)));
        const h = matvec(L["fc"], rms(x));
        for (let d = 0; d < h.length; d++) h[d] = Math.max(h[d], 0) ** 2;
        add(x, matvec(L["fc_out"], h));
      });
      if (t < given - 1) continue;
      const l = matvec(this.mat("head.weight"), rms(x));
      let top = -Infinity, total = 0;
      for (let i = 0; i < l.length; i++) top = Math.max(top, (l[i] = 15 * Math.tanh(l[i] / 15)));
      for (let i = 0; i < l.length; i++) total += Math.exp(l[i] - top);
      const mixed = l.map((u) => u - top - Math.log(total));
      let next = 0;
      if (temperature > 0) {
        const floor = topK ? Float32Array.from(mixed).sort()[mixed.length - topK] : -Infinity;
        let mx = -Infinity, sum = 0;
        for (let i = 0; i < mixed.length; i++) mx = Math.max(mx, (mixed[i] = mixed[i] < floor ? -Infinity : mixed[i] / temperature));
        for (let i = 0; i < mixed.length; i++) sum += mixed[i] = Math.exp(mixed[i] - mx);
        for (let u = rng() * sum; next < mixed.length - 1 && (u -= mixed[next]) >= 0; ) next++;
      } else {
        for (let i = 1; i < mixed.length; i++) if (mixed[i] > mixed[next]) next = i;
      }
      seq.push(next);
      yield next;
      if (next === this.END) return;
    }
  }

  /** The words of the stream, each as its tokens. A stream that did not reach the end mark loses its last, unfinished word. */
  tokens(text: string, writer: string, prefix: number[][], temperature: number, topK: number | null, rng: () => number): number[][] {
    const out = [...this.raw(text, writer, prefix, temperature, topK, rng)];
    const done = out[out.length - 1] === this.END;
    const words: number[][] = [[]];
    for (const t of done ? out.slice(0, -1) : out) t === this.WORD ? words.push([]) : words[words.length - 1].push(t);
    const kept = words.filter((u) => u.length);
    return done ? kept : kept.slice(0, -1);
  }

  /** Tokens to flat (x, y, down) triples in model units: the pen's path, with each pen-down run smoothed into a curve. */
  decode(tokens: number[]): Float32Array {
    const p: number[] = [];
    let x = 0, y = 0, down = false;
    for (const t of tokens) {
      if (t === DOWN) {
        down = true;
        p.push(x, y, 1);
      } else if (t === UP) {
        if (down) p.push(x, y, 0);
        down = false;
      } else if (this.paths[t].length) {
        if (down) for (const [dx, dy] of this.paths[t]) p.push(x + dx, y + dy, 1);
        x += this.deltas[t][0];
        y += this.deltas[t][1];
      }
    }
    const out = Float64Array.from(p, (u, i) => (i % 3 === 2 ? u : u * this.grid)), raw = out.slice();
    for (const [a, b] of spanIndexes(raw)) {
      for (let i = a + 1; b - a >= 3 && i < b - 1; i++) {
        out[3 * i] = (raw[3 * i - 3] + raw[3 * i] + raw[3 * i + 3]) / 3;
        out[3 * i + 1] = (raw[3 * i - 2] + raw[3 * i + 1] + raw[3 * i + 4]) / 3;
      }
      curve(Array.from({ length: b - a }, (_, i) => [out[3 * (a + i)], out[3 * (a + i) + 1]] as V2), this.grid).forEach(([cx, cy], i) => {
        out[3 * (a + i)] = cx;
        out[3 * (a + i) + 1] = cy;
      });
    }
    return Float32Array.from(out);
  }

  /** Writes `text` word by word (two at a time, as the original does), yielding each word's decoded triples. */
  *write(text: string, writer = "", temperature = 0, topK: number | null = null, seed = 0, nAtATime = 2): Generator<Float32Array> {
    const rng = mulberry(seed), texts = text.split(/\s+/).filter(Boolean), bytes = (s: string) => new TextEncoder().encode(s).length;
    let prior: string[] = [], priorTokens: number[][] = [];
    for (let i = 0; i < texts.length; i += nAtATime) {
      const chunk = texts.slice(i, i + nAtATime);
      if (bytes([...prior, ...chunk].join(" ")) > this.max_text_length) [prior, priorTokens] = [[], []];
      let tokens = this.tokens([...prior, ...chunk].join(" "), writer, priorTokens, temperature, topK, rng);
      for (const word of chunk.slice(tokens.length)) tokens.push(this.tokens(word, writer, [], temperature, topK, rng)[0] || []);
      tokens = tokens.slice(0, chunk.length);
      for (const t of tokens) yield this.decode(t);
      [prior, priorTokens] = tokens.every((t) => t.length) ? [chunk.slice(-1), tokens.slice(-1)] : [[], []];
    }
  }
}

function spanIndexes(p: ArrayLike<number>): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0, a = -1, n = p.length / 3; i <= n; i++) {
    const down = i < n && p[3 * i + 2] === 1;
    if (down && a < 0) a = i;
    if (!down && a >= 0) {
      out.push([a, i]);
      a = -1;
    }
  }
  return out;
}

/** The strokes for a name or short phrase in one hand: words decoded, set on one line, the baseline at y = 0 (y down). */
export function writeStrokes(pen: Pen, text: string, writer: string, temperature = 0, seed = 0): Stroke[] {
  const words: Stroke[][] = [];
  for (const triples of pen.write(text, writer, temperature, null, seed)) words.push(pointsToStrokes(triples));
  return layoutWords(words);
}
