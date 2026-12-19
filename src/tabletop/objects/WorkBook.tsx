import { useMemo } from "react";
import * as THREE from "three";
import { toy } from "../three/materials";
import { FS, ROLE_BOX, ROLES, type RoleShown, drawBlue, drawBlueMask, drawInk } from "./coverArt";
import { WHITE } from "../shades.ts";

/**
 * The book: a cloth hardcover in a yellow-green matcha cloth. Its cover is Dvija's Figma design (15 Dec; coverArt.ts): the name, the role
 * and "Portfolio" with the year printed in white ink that sinks into the weave, and a big blue arc printed glossy, with a rainbow sheen
 * that follows the cursor. The spine reads "Dvija Patel" and "Portfolio" with the year, in foil.
 *
 * Built like a real hardcover: a cloth case (two boards and a flat spine with rounded edges, a joint groove either side of the spine)
 * overhanging a white page block by ~3 mm, whose fine page lines show at head, foot and fore-edge. The cloth has a woven colour map and
 * normal map; the foil is stamped in (a normal-map bevel, smoother and a little metallic).
 *
 * Object space: origin at the middle of its foot, cover facing +Z, spine at -X.
 */

/** Its size in scene units (the closed book on the desk is squeezed thinner by bookPose.thicknessScale). */
export const WORK_SIZE = { width: 0.92, height: 1.14, depth: 0.19 };

/**
 * What the open book (scene/OpenBook.tsx) needs to wear this book's look: the board thickness and corner radius seen front-on, and the
 * materials for the cover (outside, inside, edges), the back cover, the spine and the page block.
 */
export type BookSkin = {
  board: number;
  corner: number;
  coverFront: THREE.Material;
  coverInside: THREE.Material;
  coverEdge: THREE.Material;
  backCover: THREE.Material;
  spine: THREE.Material;
  pageEdge: THREE.Material;
  pageFace: THREE.Material;
};

/* ---------- Measurements (scene units; 1 unit is about 25 cm) ---------- */

const W = 0.92;
const H = 1.14;
const T = 0.19;
/** Board thickness (with its cloth), and the cloth spine's thickness. */
const B = 0.014;
const TS = 0.012;
/** The boards overhang the page block by about 3 mm all round. */
const OVER = 0.012;
/** Rounding of the boards' edges, and of the spine's two edges. */
const RE = 0.004;
const RS = 0.02;
/** Edge rounding at the head and foot. */
const RB = 0.003;
/** Joint groove: centre's distance from the spine, width, depth. */
const GX = 0.056;
const GW = 0.024;
const GD = 0.008;

/* ---------- Colours (sRGB) ---------- */

/**
 * The cover's look, tuned by Dvija in the holo lab (tools/holo-lab, export of 11 Dec): cloth and foil colours, the weave, the stamping and
 * the foil's sheen. Colours sRGB; angle in degrees; spot and bandScale in cover units.
 */
const LOOK = {
  weave: { strength: 1.05, scale: 0.75 },
  // 1.32 in the lab for the blue; white at that would burn out to pure white, so it is lit as it is.
  foil: { brightness: 1 },
  // Lilac to a soft cyan and back (Dvija, 11 Dec), soft: hue swings 0.21 (lilac) to 0.45 (a light cyan-blue; less cyan, as asked), half saturated, a little at rest
  // and more under the cursor. The lab's other settings stand.
  holo: { rest: 0.22, hover: 0.6, spread: 0.24, hue: 0.33, saturation: 0.55, bandScale: 1.8, angle: 37, wobble: 0.4, spot: 0.15 },
  // A little shine (the foil a touch glossy, so the cursor's light glints in it) and glow (the foil brightens under the cursor).
  // Reflective (Dvija, 11 Dec: foil only, noticeable but soft): glossier foil, a bright core right under the cursor and a thin
  // diagonal streak through it, as light runs across a mirror-foil stamp.
  shine: { roughness: 0.32, glow: 0.18, glint: 0.32, core: 0.05, streak: 0.018, streakLen: 0.22 },
  // Gentler press (Dvija, 14 Dec): the stamp reads as a soft dent, not a chunky bevel (was depth 3, normal 0.34).
  emboss: { depth: 1.1, normal: 0.12 },
  // The front cover (Dvija, 15 Dec). Ink: printed into the cloth, so the weave shows through it (how much of the cloth's own shading it
  // keeps) and it stays matte. Blue: a glossy print, the weave only faint under it. Gloss: the rainbow sheen on the blue, faint at rest
  // and stronger in a spot around the cursor.
  ink: { cover: 0.9, weave: 1.4, press: 0.25 },
  // The blue's reflective coat (Dvija, 15 Dec: "a reflective layer that reacts to ambient light", in place of the cursor glow): a clear,
  // smooth lacquer over the print that mirrors the room's light (RoomEnvironment and the lamps), so it shifts as the book and the view
  // move. weave: how much of the cloth shows through; grain: a fine, even tooth in the surface (Dvija, 15 Dec: "a little textured
  // surface roughness, subtle"); tooth: how much that texture breaks up the coat's reflections. coat: how strong; coatRoughness: how soft its reflections are (a satin gloss, not a mirror: Dvija, 15 Dec, the sharp one read
  // as fake); reflect: their strength (1 is physical, Fresnel and all); dark/light: how far the lighting may shade Figma's blue under it.
  // Only the room's light is reflected, not the lamps': the cursor's light would burn a hot spot into it.
  blue: { roughness: 0.3, weave: 0.4, grain: 0.35, tooth: 0.2, coat: 1, coatRoughness: 0.32, reflect: 1, dark: 0.85, light: 1.05 },
};
const CLOTH: [number, number, number] = [0x95, 0x97, 0x11];
/** The foil: a soft white (#F2F4F7; never pure white), fully metallic, a little glossy (Dvija, 11 Dec: white, not blue); the holographic
 * shader (holoFoil) adds a sheen of colour under the cursor. */
const FOIL: [number, number, number] = [0xf2, 0xf4, 0xf7];
// The inside of the cover and the page block: the printed pages' cool white (Dvija, 12 Dec: the cream showed as beige mid-flip).
const ENDPAPER = WHITE[20];
const PAPER = WHITE[20];

/* ---------- Textures ---------- */

/** Pixels per scene unit, for every cloth texture, so the weave is one scale everywhere. */
const PXU = 1113;
const TW = 1024;
const TH = Math.round((TW * H) / W);
const SW = Math.round(T * PXU);
const PITCH = 5;
const FONT = '"DM Sans", "Helvetica Neue", Helvetica, Arial, sans-serif';

function rnd(a: number, b: number) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Irregular thread boundaries along one axis: each thread 3 to 8 px wide, so nothing repeats on a grid. */
function threads(n: number, seed: number) {
  const idx = new Int32Array(n);
  const frac = new Float32Array(n);
  let x = 0;
  let t = 0;
  while (x < n) {
    const w = 3 + Math.floor(rnd(t, seed) * 6);
    for (let i = 0; i < w && x + i < n; i++) {
      idx[x + i] = t;
      frac[x + i] = (i + 0.5) / w;
    }
    x += w;
    t++;
  }
  return { idx, frac };
}

/** Value noise along a thread: slubs, where the yarn thickens and thins. */
function slub(t: number, p: number, seed: number) {
  const q = p / 19;
  const i = Math.floor(q);
  const f = q - i;
  const s = f * f * (3 - 2 * f);
  return rnd(t * 31 + i, seed) * (1 - s) + rnd(t * 31 + i + 1, seed) * s;
}

/** A linen-like height field (0 to 1): uneven warp and weft yarns, randomly over and under, with slubs and fibre noise. */
function weaveField(w: number, h: number) {
  const f = new Float32Array(w * h);
  const cols = threads(w, 11);
  const rows = threads(h, 23);
  for (let y = 0; y < h; y++) {
    const cy = rows.idx[y];
    const fy = rows.frac[y];
    for (let x = 0; x < w; x++) {
      const cx = cols.idx[x];
      const fx = cols.frac[x];
      const over = rnd(cx * 7 + 3, cy * 5 + 1) > 0.5 ? 1 : 0;
      const bx = Math.pow(Math.sin(Math.PI * fx), 0.7);
      const by = Math.pow(Math.sin(Math.PI * fy), 0.7);
      const sw = 0.55 + 0.45 * slub(cx, y, 5);
      const sf = 0.55 + 0.45 * slub(cy, x, 6);
      let v = over ? bx * sw * (0.7 + 0.3 * by) : by * sf * (0.7 + 0.3 * bx);
      v += (rnd(x, y) - 0.5) * 0.12;
      f[y * w + x] = Math.min(1, Math.max(0, v));
    }
  }
  return f;
}

let weaveCache: Float32Array | null = null;
/** The weave at the lab's scale (finer below 1), resampled to the cover's TW x TH. */
const weave = () => (weaveCache ??= scaled(LOOK.weave.scale));
function scaled(k: number) {
  if (k === 1) return weaveField(TW, TH);
  const fw = Math.ceil(TW / k) + 2;
  const fh = Math.ceil(TH / k) + 2;
  const f = weaveField(fw, fh);
  const out = new Float32Array(TW * TH);
  for (let y = 0; y < TH; y++) {
    const sy = y / k;
    const iy = Math.min(fh - 2, Math.floor(sy));
    const ty = sy - iy;
    for (let x = 0; x < TW; x++) {
      const sx = x / k;
      const ix = Math.min(fw - 2, Math.floor(sx));
      const tx = sx - ix;
      const i = iy * fw + ix;
      out[y * TW + x] = (f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + fw] * (1 - tx) + f[i + fw + 1] * tx) * ty;
    }
  }
  return out;
}

function blur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const k = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = -r; x <= r; x++) s += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = s / k;
      s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / k;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/* ---------- The type ---------- */

/** The spine, in its own canvas (SW wide, TH tall): the name, then "Portfolio" and the year at the foot. Turned so the type reads downward. */
function spineType(g: CanvasRenderingContext2D) {
  g.save();
  g.translate(SW, 0);
  g.rotate(Math.PI / 2);
  g.scale(PXU, PXU);
  g.fillStyle = WHITE[10];
  g.textBaseline = "middle";
  g.font = `600 0.05px ${FONT}`;
  g.fillText("Dvija Patel", 0.09, T / 2);
  g.textAlign = "right";
  g.font = `500 0.034px ${FONT}`;
  g.fillText(`Portfolio ${new Date().getFullYear()}`, H - 0.09, T / 2);
  g.restore();
}

/** Redraws the spine's small type once DM Sans (loaded by index.css) is ready. */
function whenFont(redraw: () => void) {
  if (typeof document === "undefined" || !document.fonts) return;
  // DM Sans for the spine and the cover, Aleo italic for the letters of the cover's name.
  const specs = [`700 40px "DM Sans"`, `600 40px "DM Sans"`, `italic 600 40px "Aleo"`];
  let done = false;
  const check = () => {
    if (done || !specs.every((sp) => document.fonts.check(sp))) return;
    done = true;
    redraw();
    document.fonts.removeEventListener("loadingdone", check);
  };
  document.fonts.addEventListener("loadingdone", check);
  Promise.all(specs.map((sp) => document.fonts.load(sp))).then(check, () => {});
}

/* ---------- Painting cloth ---------- */

type Layers = { color: HTMLCanvasElement; normal: HTMLCanvasElement; orm: HTMLCanvasElement };

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Foil coverage padding (px) a repaint needs around its region: the widest blur (3) plus the normals' neighbour. */
const PAD = 5;

/**
 * Paints cloth (and optionally foil stamped into it) onto the layers: colour, normal map, an occlusion-roughness-metalness map and,
 * if given, the holographic map (R: where the foil is, G: the film's thickness bands). `mask` is the foil's coverage (0 to 1) over the
 * whole canvas, or null. Only the region (x, y, rw, rh) is painted, so a small change (a typed letter, a shape popping in) repaints
 * only its own few pixels.
 */
/** The blue's fine tooth: soft value noise about two texels across, 0..1, the same everywhere it is asked (Dvija, 15 Dec). */
function grainAt(x: number, y: number) {
  const h = (a: number, b: number) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const fx = x / 2, fy = y / 2;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * sx;
  const b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * sx;
  return 0.65 * (a + (b - a) * sy) + 0.35 * h(x, y);
}

/** The front cover's print: where the blue is (0 to 1) and its colour (RGBA, the cover's size). With it, the mask is white ink, not foil. */
type Print = { blue: Float32Array; rgb: Uint8ClampedArray };

function paintCloth(layers: Layers, w: number, h: number, mask: Float32Array | null, x = 0, y = 0, rw = w, rh = h, holo?: HTMLCanvasElement, print?: Print) {
  x = Math.max(0, Math.floor(x));
  y = Math.max(0, Math.floor(y));
  rw = Math.min(w - x, Math.ceil(rw));
  rh = Math.min(h - y, Math.ceil(rh));
  if (rw <= 0 || rh <= 0) return;
  // The padded crop the blur and the normals read from.
  const px0 = Math.max(0, x - PAD);
  const py0 = Math.max(0, y - PAD);
  const px1 = Math.min(w, x + rw + PAD);
  const py1 = Math.min(h, y + rh + PAD);
  const cw = px1 - px0;
  const chh = py1 - py0;
  let crop: Float32Array | null = null;
  if (mask) {
    crop = new Float32Array(cw * chh);
    for (let yy = 0; yy < chh; yy++) crop.set(mask.subarray((py0 + yy) * w + px0, (py0 + yy) * w + px1), yy * cw);
  }
  const wv = weave();
  const soft = crop ? blur(crop, cw, chh, 1) : null;
  const soft2 = crop ? blur(crop, cw, chh, 3) : null;
  const height = new Float32Array(cw * chh);
  for (let yy = 0; yy < chh; yy++) {
    for (let xx = 0; xx < cw; xx++) {
      const k = yy * cw + xx;
      const wh = wv[(py0 + yy) * TW + (px0 + xx)];
      const b = soft ? soft[k] : 0;
      const b2 = soft2 ? soft2[k] : 0;
      // Stamped in (debossed): a pressed-down dish with a soft wall, LOOK's depth deep.
      // The wall term is softened (Dvija, 14 Dec): more of the wide blur, less of the tight one, so the edge rolls off instead of cutting.
      if (print) {
        // Printed, not stamped: the weave runs on under the ink (pressed in just a little) and only faintly under the glossy blue.
        const bl = print.blue[(py0 + yy) * w + (px0 + xx)];
        // The green and the blue share one surface (Dvija, 15 Dec: "make the green area texture same as the blue"): the same faint
        // weave and fine grain everywhere on the front; only their colour and gloss differ.
        const gr = (grainAt(px0 + xx, py0 + yy) - 0.5) * LOOK.blue.grain;
        height[k] = ((wh - 0.5) * LOOK.blue.weave + gr) * LOOK.weave.strength - LOOK.emboss.depth * LOOK.ink.press * b;
      } else {
        // The spine and back wear the front's cloth too (Dvija, 15 Dec: "match them"): the same faint weave and fine grain.
        const gr = (grainAt(px0 + xx, py0 + yy) - 0.5) * LOOK.blue.grain;
        height[k] = ((wh - 0.5) * LOOK.blue.weave + gr) * LOOK.weave.strength * (1 - b) - LOOK.emboss.depth * (1.4 * b + 1.6 * b2);
      }
    }
  }
  const col = new ImageData(rw, rh);
  const orm = new ImageData(rw, rh);
  const nrm = new ImageData(rw, rh);
  const hol = holo ? new ImageData(rw, rh) : null;
  const K = 1.3;
  for (let yy = 0; yy < rh; yy++) {
    for (let xx = 0; xx < rw; xx++) {
      const gx = x + xx;
      const gy = y + yy;
      const ck = (gy - py0) * cw + (gx - px0);
      const o = (yy * rw + xx) * 4;
      const wh = wv[gy * TW + gx];
      const m = crop ? crop[ck] : 0;
      const b = soft ? soft[ck] : 0;
      const vary = 1 + (rnd(Math.floor(gx / PITCH), 7) - 0.5) * 0.025 + (rnd(Math.floor(gy / PITCH), 9) - 0.5) * 0.025;
      const shade = (0.97 + 0.1 * (wh - 0.5) * LOOK.weave.strength) * vary;
      const greenTone = 0.97 / (1 - 0.03 * LOOK.blue.weave);
      const pi = gy * w + gx;
      const bl = print ? print.blue[pi] : 0;
      if (print) {
        // The blue print over the cloth, a whisper of the weave in it; then the white ink over both, the cloth's shading showing
        // through it (LOOK.ink) so it reads as printed into the weave, never a flat white.
        // One surface shade for the green and the blue alike (the same texture on both).
        const bs = (1 + (shade - 1) * LOOK.blue.weave) * (1 + (grainAt(gx, gy) - 0.5) * 0.04 * LOOK.blue.grain);
        const inkShade = 1 + (shade - 1) * LOOK.ink.weave;
        for (let c = 0; c < 3; c++) {
          // (greenTone keeps the green as dark as it was under the full weave: only its texture changes.)
          const under = (CLOTH[c] * greenTone * (1 - bl) + print.rgb[pi * 4 + c] * bl) * bs;
          col.data[o + c] = Math.min(255, under * (1 - m * LOOK.ink.cover) + FOIL[c] * inkShade * m * LOOK.ink.cover);
        }
      } else {
        // Foil: smooth, bright, a hint of the weave through it.
        const fs = 0.98 + 0.03 * wh;
        const cs = greenTone * (1 + (shade - 1) * LOOK.blue.weave) * (1 + (grainAt(gx, gy) - 0.5) * 0.04 * LOOK.blue.grain);
        for (let c = 0; c < 3; c++) col.data[o + c] = Math.min(255, CLOTH[c] * cs * (1 - m) + FOIL[c] * fs * m);
      }
      col.data[o + 3] = 255;
      orm.data[o] = 255;
      if (print) {
        // Matte cloth and ink, the blue glossy; nothing metallic.
        const tooth = (grainAt(gx, gy) - 0.5) * 0.16 * LOOK.blue.grain;
        const rough = (0.88 * (1 - bl) + LOOK.blue.roughness * bl + tooth) * (1 - m) + 0.9 * m;
        orm.data[o + 1] = Math.round(255 * rough);
        orm.data[o + 2] = 0;
      } else {
        // The foil: fully metallic, a little glossy (LOOK.shine).
        const tooth = (grainAt(gx, gy) - 0.5) * 0.16 * LOOK.blue.grain;
        orm.data[o + 1] = Math.round(255 * ((0.88 + tooth) * (1 - b) + LOOK.shine.roughness * b));
        orm.data[o + 2] = Math.round(255 * b);
      }
      orm.data[o + 3] = 255;
      const lx = gx - px0;
      const ly = gy - py0;
      const xl = height[ly * cw + Math.max(0, lx - 1)];
      const xr = height[ly * cw + Math.min(cw - 1, lx + 1)];
      const yu = height[Math.max(0, ly - 1) * cw + lx];
      const yd = height[Math.min(chh - 1, ly + 1) * cw + lx];
      let nx = -(xr - xl) * 0.5 * K;
      let ny = (yd - yu) * 0.5 * K;
      const l = Math.hypot(nx, ny, 1);
      nx /= l;
      ny /= l;
      nrm.data[o] = Math.round((nx * 0.5 + 0.5) * 255);
      nrm.data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nrm.data[o + 2] = Math.round((1 / l) * 0.5 * 255 + 127.5);
      nrm.data[o + 3] = 255;
      if (hol) {
        const band = 0.5 + 0.5 * Math.sin((gx + gy * 0.8) / (w * 0.11) + Math.sin(gy / (h * 0.07)) * 0.9);
        // R: where the sheen goes: the foil, or on the front cover the blue (not under the ink).
        hol.data[o] = Math.round(255 * (print ? bl * (1 - m) : b));
        hol.data[o + 1] = Math.round(255 * band);
        hol.data[o + 3] = 255;
      }
    }
  }
  layers.color.getContext("2d")!.putImageData(col, x, y);
  layers.normal.getContext("2d")!.putImageData(nrm, x, y);
  if (layers.orm.width === w) layers.orm.getContext("2d")!.putImageData(orm, x, y);
  if (holo && hol) holo.getContext("2d")!.putImageData(hol, x, y);
}

function maskOf(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  draw(g);
  const d = g.getImageData(0, 0, w, h).data;
  const m = new Float32Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
  return m;
}

function tex(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------- The cover ---------- */

/** The typewriter's pace (ms): how long a whole role rests, each letter erased and typed, the pause between, and the caret's blink. */
const TYPING = { hold: 2600, erase: 38, gap: 320, type: 82, blink: 530 };

/** Which role is shown, and how far typed, at `t` ms into the loop (ROLES in turn: rest, erase, pause, type the next). */
function roleAt(t: number): RoleShown {
  const T = TYPING;
  const len = (r: [string, string]) => r[0].length + r[1].length;
  const cycle = ROLES.reduce((sum, r, i) => sum + T.hold + len(r) * T.erase + T.gap + len(ROLES[(i + 1) % ROLES.length]) * T.type, 0);
  t %= cycle;
  const part = (r: [string, string], k: number, caret: boolean): RoleShown => ({
    lines: [r[0].slice(0, Math.min(k, r[0].length)), r[1].slice(0, Math.max(0, k - r[0].length))],
    caret: caret ? (k <= r[0].length ? 0 : 1) : null,
  });
  const blinkOn = (u: number) => Math.floor(u / T.blink) % 2 === 0;
  for (let i = 0; ; i = (i + 1) % ROLES.length) {
    const r = ROLES[i];
    const next = ROLES[(i + 1) % ROLES.length];
    // Resting whole, the caret blinking at the end of its last line.
    if (t < T.hold) return part(r, len(r), blinkOn(t));
    t -= T.hold;
    // Erased from the end, the caret solid as it goes.
    if (t < len(r) * T.erase) return part(r, len(r) - 1 - Math.floor(t / T.erase), true);
    t -= len(r) * T.erase;
    // A beat with nothing there but the caret.
    if (t < T.gap) return part(next, 0, blinkOn(t + T.blink));
    t -= T.gap;
    // The next one typed in, a letter at a time.
    if (t < len(next) * T.type) return part(next, Math.floor(t / T.type) + 1, true);
    t -= len(next) * T.type;
  }
}

/**
 * Uploads one region of a canvas into its texture, instead of the whole canvas (a typed letter changes a few hundred pixels of a
 * 1024 px map). Falls back to a full upload when the texture is not on the GPU yet.
 */
function uploadRegion(gl: THREE.WebGLRenderer, t: THREE.Texture, src: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  const p = gl.properties.get(t) as { __webglTexture?: WebGLTexture; __version?: number };
  if (!p.__webglTexture || p.__version !== t.version) {
    t.needsUpdate = true;
    return;
  }
  const c = gl.getContext();
  gl.state.bindTexture(c.TEXTURE_2D, p.__webglTexture);
  c.pixelStorei(c.UNPACK_FLIP_Y_WEBGL, t.flipY);
  c.pixelStorei(c.UNPACK_PREMULTIPLY_ALPHA_WEBGL, t.premultiplyAlpha);
  c.pixelStorei(c.UNPACK_ALIGNMENT, 4);
  c.pixelStorei(c.UNPACK_COLORSPACE_CONVERSION_WEBGL, c.NONE);
  const data = src.getContext("2d")!.getImageData(x, y, w, h);
  c.texSubImage2D(c.TEXTURE_2D, 0, x, t.flipY ? src.height - y - h : y, c.RGBA, c.UNSIGNED_BYTE, data);
  if (t.generateMipmaps && t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter) c.generateMipmap(c.TEXTURE_2D);
}

/**
 * The front cover (coverArt): the white ink's coverage, and the blue arc's coverage and colour, painted into the cloth. The role at
 * the top right types itself through ROLES (Dvija, 18 Dec: a typewriter swap); each step repaints and uploads only the role's box.
 * Still (reduced motion), it shows the first role whole.
 */
function makeCover(layers: Layers, holoCanvas: HTMLCanvasElement) {
  let textures: THREE.Texture[] = [];
  // White where the cloth's sheen shows, black on the blue (its coat reflects instead).
  const sheenCanvas = canvas(TW, TH);
  const year = new Date().getFullYear();
  const draw = (fn: (g: CanvasRenderingContext2D) => void) => {
    const c = canvas(TW, TH);
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.scale(PXU, PXU);
    fn(g);
    return g.getImageData(0, 0, TW, TH).data;
  };
  const alpha = (d: Uint8ClampedArray) => {
    const m = new Float32Array(TW * TH);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
    return m;
  };
  // The role's box in texture px, padded so the ink's soft edge and the normals repaint whole.
  const k = FS * PXU;
  const box = {
    x: Math.max(0, Math.floor(ROLE_BOX.x0 * k) - PAD),
    y: Math.max(0, Math.floor(ROLE_BOX.y0 * k) - PAD),
  };
  const bw = Math.min(TW, Math.ceil(ROLE_BOX.x1 * k) + PAD) - box.x;
  const bh = Math.min(TH, Math.ceil(ROLE_BOX.y1 * k) + PAD) - box.y;
  let role: RoleShown = { lines: ROLES[0], caret: null };
  let roleKey = "";
  const keyOf = (r: RoleShown) => `${r.lines[0]}|${r.lines[1]}|${r.caret}`;
  let ink: Float32Array | null = null;
  let print: Print | null = null;
  // A canvas the size of the cover that the role is drawn into, cleared and read only inside the role's box.
  const roleCanvas = canvas(TW, TH);
  const roleG = roleCanvas.getContext("2d", { willReadFrequently: true })!;
  const repaintAll = () => {
    ink = alpha(draw((g) => drawInk(g, year, role)));
    print = { blue: alpha(draw(drawBlueMask)), rgb: draw(drawBlue) };
    roleKey = keyOf(role);
    paintCloth(layers, TW, TH, ink, 0, 0, TW, TH, holoCanvas, print);
    const sg = sheenCanvas.getContext("2d")!;
    const sd = sg.createImageData(TW, TH);
    for (let i = 0; i < print.blue.length; i++) {
      const v = Math.round(255 * (1 - print.blue[i]));
      sd.data[i * 4] = sd.data[i * 4 + 1] = sd.data[i * 4 + 2] = v;
      sd.data[i * 4 + 3] = 255;
    }
    sg.putImageData(sd, 0, 0);
    for (const t of textures) t.needsUpdate = true;
  };
  /** Repaints only the role's box with the role as it is now, and uploads just that box. */
  const repaintRole = (gl: THREE.WebGLRenderer) => {
    if (!ink || !print) return;
    roleG.setTransform(1, 0, 0, 1, 0, 0);
    roleG.clearRect(box.x, box.y, bw, bh);
    roleG.save();
    roleG.beginPath();
    roleG.rect(box.x, box.y, bw, bh);
    roleG.clip();
    roleG.scale(PXU, PXU);
    drawInk(roleG, year, role);
    roleG.restore();
    const d = roleG.getImageData(box.x, box.y, bw, bh).data;
    for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) ink[(box.y + yy) * TW + box.x + xx] = d[(yy * bw + xx) * 4 + 3] / 255;
    // The padding stays as it was (only the inner box changed), so the blur and normals read true values at its edge.
    const ix = box.x + PAD, iy = box.y + PAD, iw = bw - 2 * PAD, ih = bh - 2 * PAD;
    paintCloth(layers, TW, TH, ink, ix, iy, iw, ih, holoCanvas, print);
    // map, normal, orm, holo (the sheen map follows the blue, which the role never touches).
    const srcs = [layers.color, layers.normal, layers.orm, holoCanvas];
    textures.slice(0, 4).forEach((t, i) => uploadRegion(gl, t, srcs[i], ix, iy, iw, ih));
  };
  repaintAll();
  // The typewriter's own clock: it only runs while the cover is ticked (closed and seen), and never leaps after a pause.
  let clock = 0;
  let last = -1;
  return {
    sheenCanvas,
    bind(ts: THREE.Texture[]) {
      textures = ts;
    },
    repaintAll,
    tick(gl: THREE.WebGLRenderer, now: number, still: boolean) {
      if (last >= 0) clock += Math.min(100, Math.max(0, now - last));
      last = now;
      const next: RoleShown = still ? { lines: ROLES[0], caret: null } : roleAt(clock);
      const key = keyOf(next);
      if (key === roleKey) return;
      role = next;
      roleKey = key;
      repaintRole(gl);
    },
  };
}

function makeMaterials() {
  const front: Layers = { color: canvas(TW, TH), normal: canvas(TW, TH), orm: canvas(TW, TH) };
  const holoCanvas = canvas(TW, TH);
  const cover = makeCover(front, holoCanvas);

  const back: Layers = { color: canvas(TW, TH), normal: canvas(TW, TH), orm: canvas(8, 8) };
  paintCloth(back, TW, TH, null);

  const spine: Layers = { color: canvas(SW, TH), normal: canvas(SW, TH), orm: canvas(SW, TH) };
  const spineHoloCanvas = canvas(SW, TH);
  const paintSpine = () => {
    paintCloth(spine, SW, TH, maskOf(SW, TH, (g) => spineType(g)), 0, 0, SW, TH, spineHoloCanvas);
  };
  paintSpine();

  const frontTex = { map: tex(front.color, true), normal: tex(front.normal, false), orm: tex(front.orm, false) };
  const spineTex = { map: tex(spine.color, true), normal: tex(spine.normal, false), orm: tex(spine.orm, false) };
  const backTex = { map: tex(back.color, true), normal: tex(back.normal, false) };
  whenFont(() => {
    cover.repaintAll();
    paintSpine();
    spineTex.map.needsUpdate = true;
    spineTex.normal.needsUpdate = true;
    spineTex.orm.needsUpdate = true;
    spineHolo.needsUpdate = true;
  });

  const cloth = (extra: THREE.MeshPhysicalMaterialParameters) =>
    toy(WHITE[10], {
      roughness: 1,
      metalness: 0,
      clearcoat: 0,
      sheen: 0.45,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color("#D9D07A"),
      normalScale: new THREE.Vector2(0.22, 0.22),
      ...extra,
    });
  const stamped = (t: typeof frontTex) =>
    cloth({ map: t.map, normalMap: t.normal, roughnessMap: t.orm, metalnessMap: t.orm, metalness: 1, normalScale: new THREE.Vector2(LOOK.emboss.normal, LOOK.emboss.normal) });

  // Holographic foil (Dvija, 11 Dec, tuned in the holo lab): blue foil, plain at rest; under the cursor a subtle sheen of nearby hues
  // (holoFoil).
  const holo = tex(holoCanvas, false);
  const spineHolo = tex(spineHoloCanvas, false);
  // The front is printed, not foiled (Dvija, 15 Dec): the blue arc wears a clear reflective coat, only where the holo map's R says (the
  // blue, not under the ink); the cloth's warm sheen is kept off the blue (sheenColorMap).
  const sheenTex = tex(cover.sheenCanvas, true);
  const frontMat = coatedBlue(stamped(frontTex), holo);
  frontMat.setValues({
    clearcoat: LOOK.blue.coat,
    clearcoatMap: holo,
    clearcoatRoughness: LOOK.blue.coatRoughness,
    // The coat follows the surface's tooth a little, so its reflections break up softly instead of sliding like glass.
    clearcoatNormalMap: frontTex.normal,
    clearcoatNormalScale: new THREE.Vector2(LOOK.blue.tooth, LOOK.blue.tooth),
    sheenColorMap: sheenTex,
  });
  const spineMat = holoFoil(stamped(spineTex), spineHolo, spineHoloU, "work-spine-holo");

  cover.bind([frontTex.map, frontTex.normal, frontTex.orm, holo, sheenTex]);

  return {
    cover,
    front: frontMat,
    spine: spineMat,
    back: cloth({ map: backTex.map, normalMap: backTex.normal, roughness: 0.88 }),
    edge: toy(`rgb(${CLOTH.map((c) => Math.round(c * 0.9)).join(",")})`, { roughness: 0.9, clearcoat: 0, sheen: 0.3, sheenRoughness: 0.8 }),
    inside: toy(ENDPAPER, { roughness: 0.92, clearcoat: 0, sheen: 0 }),
    pageEdge: leaves(),
    pageFace: toy(PAPER, { roughness: 0.9, clearcoat: 0, sheen: 0 }),
  };
}

/**
 * The page block's cut edges: white paper with the leaves showing as fine
 * lines. The lines are layers along the book's Z (its thickness), so this
 * works on any page block in book space; they fade out where they'd be finer
 * than a pixel.
 */
function leaves() {
  const m = toy(PAPER, { roughness: 0.92, clearcoat: 0, sheen: 0 });
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vLeaf;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLeaf = position.z;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vLeaf;").replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        float l = vLeaf / 0.0011;
        float id = floor(l);
        float d = min(fract(l), 1.0 - fract(l));
        float fw = fwidth(l);
        float line = 1.0 - smoothstep(0.1, 0.1 + fw * 1.2, d);
        float h = fract(sin(id * 91.3458) * 47453.5453);
        float dark = 0.06 + 0.08 * h + step(0.86, h) * 0.14;
        diffuseColor.rgb *= 1.0 - line * dark * (1.0 - smoothstep(0.35, 0.7, fw));
      }`,
    );
  };
  m.customProgramCacheKey = () => "work-leaves";
  return m;
}

let shared: ReturnType<typeof makeMaterials> | null = null;
const materials = () => (shared ??= makeMaterials());

/**
 * The blue under its coat (Dvija, 15 Dec). Three's lighting would wash Figma's deep blue toward violet, so at the very end of the shader
 * the blue is rebuilt: Figma's colour from the map, shaded a little by the light (LOOK.blue.dark to light), and the coat's own
 * reflections of the room and the lamps (three's clearcoat terms, tone-mapped) laid over it in screen blend. `mask` is the holo map
 * (R: the blue).
 */
function coatedBlue(m: THREE.MeshPhysicalMaterial, mask: THREE.Texture) {
  const B = LOOK.blue;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.uBlueMask = { value: mask };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uBlueMask;")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        {
          float bm = texture2D(uBlueMask, vMapUv).r;
          if (bm > 0.002) {
            // Figma's blue (linear), shaded a little by how the light falls here.
            vec4 tex = texture2D(map, vMapUv);
            vec3 albedo = sRGBTransferOETF(tex).rgb;
            float la = max(dot(albedo, vec3(0.299, 0.587, 0.114)), 0.05);
            float ll = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
            float shade = clamp(ll / la, ${B.dark.toFixed(3)}, ${B.light.toFixed(3)});
            vec3 lin = tex.rgb * shade * shade;
            // The coat's reflection of the room, at physical strength, added as light (before tone mapping), as a gloss coat does.
            #ifdef USE_CLEARCOAT
              lin += clearcoatSpecularIndirect * material.clearcoat * ${B.reflect.toFixed(3)};
            #endif
            #ifdef TONE_MAPPING
              lin = toneMapping(lin);
            #endif
            vec3 col = sRGBTransferOETF(vec4(lin, 1.0)).rgb;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, clamp(col, 0.02, 0.97), bm);
          }
        }`,
      );
  };
  m.customProgramCacheKey = () => `work-front-coat:${JSON.stringify(LOOK)}`;
  return m;
}

/** The foil shader's inputs: the holo map, the cursor on the cover (uv), how vivid the band is (0..1) and a colour shift. */
type HoloU = { uHoloMap: { value: THREE.Texture | null }; uCursor: { value: THREE.Vector2 }; uAmt: { value: number }; uShift: { value: number } };
const holoU = (): HoloU => ({ uHoloMap: { value: null }, uCursor: { value: new THREE.Vector2(0.5, 0.5) }, uAmt: { value: 0 }, uShift: { value: 0 } });
const spineHoloU = holoU();

/**
 * Colours a stamped material's foil holographic. Runs last in the fragment shader (after tone mapping, so colours are as seen): the
 * foil's colour is a rainbow along a diagonal (cos palette) wobbled by the holo map's thickness bands; pale and silvery at rest,
 * saturated and bright in a soft spot around the cursor, whose rings shift the hues too. The lit result's brightness is kept on top,
 * so the stamped-in walls still read.
 */
function holoFoil(m: THREE.MeshPhysicalMaterial, map: THREE.Texture, u: HoloU, key: string) {
  u.uHoloMap.value = map;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uHoloMap;\nuniform vec2 uCursor;\nuniform float uAmt;\nuniform float uShift;")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        {
          vec4 hs = texture2D(uHoloMap, vMapUv);
          float m = hs.r;
          if (m > 0.002) {
            vec2 p = vec2(vMapUv.x * ${(W / H).toFixed(4)}, vMapUv.y);
            vec2 c = vec2(uCursor.x * ${(W / H).toFixed(4)}, uCursor.y);
            float d = length(p - c);
            float spot = uAmt * exp(-d * d / ${(LOOK.holo.spot * LOOK.holo.spot).toFixed(5)});
            // Holographic overlay (Dvija, 14 Dec): thin-film bands lilac -> soft blue -> lime, driven by the view angle, the cursor
            // and the film map, blended OVER the foil base as an overlay (main) plus a touch of exclusion, not added as light.
            float lit = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
            float a = clamp(mix(${LOOK.holo.rest.toFixed(3)}, ${LOOK.holo.hover.toFixed(3)}, clamp(spot * 1.5, 0.0, 1.0)), 0.0, 1.0);
            vec3 vdir = normalize(vViewPosition);
            float tilt = dot(normalize(normal), vdir); // 0 at a grazing view, 1 head on: the thin film's path length
            float phase = dot(p, vec2(${Math.cos((LOOK.holo.angle * Math.PI) / 180).toFixed(4)}, ${Math.sin((LOOK.holo.angle * Math.PI) / 180).toFixed(4)})) * ${LOOK.holo.bandScale.toFixed(3)}
              + (hs.g - 0.5) * ${LOOK.holo.wobble.toFixed(3)} + d * 1.6 * spot + (1.0 - tilt) * 2.4 + uShift * 0.6;
            // Fine diffraction stripes ride on the broad band.
            float stripes = 0.5 + 0.5 * sin(6.28318 * (phase * 9.0 + hs.g * 3.0));
            float t = fract(phase + 0.06 * stripes);
            // Cycle lilac -> soft blue -> lime -> lilac, smoothly.
            vec3 cL = vec3(0.784, 0.659, 0.941);
            vec3 cB = vec3(0.620, 0.773, 0.961);
            vec3 cG = vec3(0.843, 0.941, 0.290);
            vec3 hol = t < 0.3333 ? mix(cL, cB, smoothstep(0.0, 0.3333, t))
                     : t < 0.6667 ? mix(cB, cG, smoothstep(0.3333, 0.6667, t))
                     : mix(cG, cL, smoothstep(0.6667, 1.0, t));
            // A faint spectral sparkle, steeper at the cursor.
            float sp = pow(max(0.0, sin(dot(p, vec2(173.0, 131.0)) + phase * 40.0)), 24.0);
            hol = mix(hol, hol.gbr, 0.25 * stripes);
            hol += sp * (0.05 + 0.12 * spot);
            vec3 base = vec3(${FOIL.map((c) => (c / 255).toFixed(4)).join(", ")}) * (0.62 + 0.6 * lit) * ${LOOK.foil.brightness.toFixed(3)};
            base = clamp(base, 0.02, 0.98);
            hol = clamp(hol, 0.02, 0.98);
            vec3 ov = mix(2.0 * base * hol, 1.0 - 2.0 * (1.0 - base) * (1.0 - hol), step(0.5, base)); // overlay
            vec3 ex = base + hol - 2.0 * base * hol; // exclusion
            vec3 blended = mix(ov, ex, 0.22);
            vec3 foil = mix(base, blended, clamp(a * 1.35, 0.0, 1.0));
            foil += spot * ${LOOK.shine.glow.toFixed(3)} * mix(vec3(1.0), hol, 0.35);
            vec3 rain = hol;
            // The reflection: a tight core and a streak at the holo band's angle, both near-white with a touch of the sheen.
            vec2 q = p - c;
            float along = dot(q, vec2(${Math.cos(((LOOK.holo.angle + 90) * Math.PI) / 180).toFixed(4)}, ${Math.sin(((LOOK.holo.angle + 90) * Math.PI) / 180).toFixed(4)}));
            float core = exp(-d * d / ${(LOOK.shine.core ** 2).toFixed(5)});
            float streak = exp(-along * along / ${(LOOK.shine.streak ** 2).toFixed(6)}) * exp(-d * d / ${(LOOK.shine.streakLen ** 2).toFixed(5)});
            foil += uAmt * ${LOOK.shine.glint.toFixed(3)} * max(core, 0.7 * streak) * mix(vec3(1.0), rain, 0.2);
            // Never quite pure white, even at the glow's heart.
            gl_FragColor.rgb = mix(gl_FragColor.rgb, clamp(foil, 0.02, 0.97), m);
          }
        }`,
      );
  };
  // The key carries the look, so a retuned shader is never served from an older compiled program (as after a hot reload).
  m.customProgramCacheKey = () => `${key}:${JSON.stringify(LOOK)}:${FOIL.join(",")}`;
  return m;
}

/** Drives the live cover (the role typing itself); call each frame while the closed cover can be seen. */
export function coverTick(gl: THREE.WebGLRenderer, now: number, still = false) {
  shared?.cover.tick(gl, now, still);
}

/**
 * The spine foil's light: a colour shift from the cursor's place on screen, so its hues drift as it moves. (The front cover has no
 * cursor light any more, Dvija 15 Dec: its blue reflects the room instead; `amount`, `u` and `v` are kept for the callers.)
 */
export function foilHolo(_amount: number, _u: number, _v: number, shift: number) {
  spineHoloU.uShift.value = shift;
}

/** Where the front cover's flat face starts: past the spine's rounded edge. The cover's design spans from here to the fore-edge. */
const FACE_X0 = -W / 2 + RS;
/** A point's place across the cover's design (0 at the face's spine side, 1 at the fore-edge). */
const faceU = (x: number) => (x - FACE_X0) / (W / 2 - FACE_X0);
/** Turns a point in the closed book's own space (WorkBook's: x across from the spine at -W/2, y up from the foot) into cover uv. */
export const coverUv = (x: number, y: number): [number, number] => [faceU(x), y / H];
/** The cover's face, in the book's own space (z). */
export const COVER_Z = T / 2;

/* ---------- Geometry ---------- */

type Seg = { x: number; z: number; m: number };
const MAT = { front: 0, spine: 1, back: 2, inside: 3, edge: 4 };

/** The case's cross-section (seen from above), as a closed loop, counter-clockwise in (x, z); each point carries the material of the segment that leaves it. */
function crossSection(): Seg[] {
  const hx = W / 2;
  const ht = T / 2;
  const pts: Seg[] = [];
  const add = (x: number, z: number, m: number) => pts.push({ x, z, m });
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number, m: number, skipFirst = false) => {
    for (let i = skipFirst ? 1 : 0; i <= n; i++) {
      const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
      add(cx + r * Math.cos(a), cz + r * Math.sin(a), m);
    }
  };
  // Front, outer, flat from the fore-edge to the spine: no joint groove on the front (Dvija, 11 Dec), so the cover's art runs edge to edge
  // without a line through it.
  add(hx - RE, ht, MAT.front);
  const GN = 8;
  const gx = -hx + GX;
  // The spine's two rounded edges and its flat.
  arc(-hx + RS, ht - RS, RS, 90, 180, 8, MAT.spine);
  add(-hx, -ht + RS, MAT.spine);
  arc(-hx + RS, -ht + RS, RS, 180, 270, 8, MAT.spine);
  // Back, outer; the joint groove here too.
  for (let k = -GN; k <= GN; k++) {
    const t = k / GN;
    add(gx + (t * GW) / 2, -ht + GD * 0.5 * (1 + Math.cos(Math.PI * t)), MAT.back);
  }
  // Back board's fore-edge.
  arc(hx - RE, -ht + RE, RE, 270, 360, 4, MAT.edge);
  arc(hx - RE, -ht + B - RE, RE, 0, 90, 4, MAT.edge);
  // Inside: back, round the spine, front.
  add(-hx + TS + 0.002, -ht + B, MAT.inside);
  add(-hx + TS, -ht + B + 0.002, MAT.inside);
  add(-hx + TS, ht - B - 0.002, MAT.inside);
  add(-hx + TS + 0.002, ht - B, MAT.inside);
  // Front board's fore-edge, back to the start: in the cover's own material (Dvija, 15 Dec), so where the blue arc meets the edge the
  // edge is blue and glossy too, as if the print wraps round it (its uv is the cover's last column).
  arc(hx - RE, ht - B + RE, RE, 270, 360, 4, MAT.front);
  arc(hx - RE, ht - RE, RE, 0, 90, 4, MAT.front, true);
  pts.pop();
  return pts;
}

class Build {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  groups: [number, number, number][] = [];
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number) {
    this.pos.push(x, y, z);
    this.nrm.push(nx, ny, nz);
    this.uv.push(u, w);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    const p = this.pos;
    const ux = p[b * 3] - p[a * 3];
    const uy = p[b * 3 + 1] - p[a * 3 + 1];
    const uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3];
    const vy = p[c * 3 + 1] - p[a * 3 + 1];
    const vz = p[c * 3 + 2] - p[a * 3 + 2];
    const fx = uy * vz - uz * vy;
    const fy = uz * vx - ux * vz;
    const fz = ux * vy - uy * vx;
    if (fx * fx + fy * fy + fz * fz < 1e-16) return;
    const n = this.nrm;
    const d = fx * (n[a * 3] + n[b * 3] + n[c * 3]) + fy * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) + fz * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    if (d >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }
}

/** The case: boards and spine as one cloth sheet, swept up the book with rounded head and foot. */
function caseGeometry() {
  const cs = crossSection();
  const n = cs.length;
  // Outward normals of each segment (the loop runs counter-clockwise).
  const sn = cs.map((p, i) => {
    const q = cs[(i + 1) % n];
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const l = Math.hypot(dx, dz) || 1;
    return { x: dz / l, z: -dx / l };
  });
  const vn = cs.map((_, i) => {
    const a = sn[(i + n - 1) % n];
    const b = sn[i];
    const l = Math.hypot(a.x + b.x, a.z + b.z) || 1;
    return { x: (a.x + b.x) / l, z: (a.z + b.z) / l };
  });
  // Rings up the book: bottom rounding, top rounding.
  const rings: { y: number; inset: number; f: number; ny: number }[] = [];
  const R = 4;
  for (let j = 0; j <= R; j++) {
    const a = (Math.PI / 2) * (1 - j / R);
    rings.push({ y: RB - RB * Math.sin(a), inset: RB * (1 - Math.cos(a)), f: Math.cos(a), ny: -Math.sin(a) });
  }
  for (let j = 0; j <= R; j++) {
    const a = (Math.PI / 2) * (j / R);
    rings.push({ y: H - RB + RB * Math.sin(a), inset: RB * (1 - Math.cos(a)), f: Math.cos(a), ny: Math.sin(a) });
  }
  const b = new Build();
  const uvOf = (p: Seg, y: number, m: number): [number, number] => {
    if (m === MAT.spine) return [(p.z + T / 2) / T, y / H];
    if (m === MAT.back) return [(W / 2 - p.x) / W, y / H];
    // The front's design starts where its flat face does (Dvija, 15 Dec): before, its first 2% wrapped onto the spine's rounded edge
    // and hid the thin green sliver Figma shows down the cover's left side.
    return [faceU(p.x), y / H];
  };
  const perMat: number[][] = [[], [], [], [], []];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const m = cs[i].m;
    const start = b.idx.length;
    for (let r = 0; r + 1 < rings.length; r++) {
      const quad: number[] = [];
      for (const [p, k, ring] of [
        [cs[i], i, rings[r]],
        [cs[j], j, rings[r]],
        [cs[j], j, rings[r + 1]],
        [cs[i], i, rings[r + 1]],
      ] as const) {
        const nv = vn[k];
        const x = p.x - nv.x * ring.inset;
        const z = p.z - nv.z * ring.inset;
        const [u, w] = uvOf(p, ring.y, m);
        quad.push(b.v(x, ring.y, z, nv.x * ring.f, ring.ny, nv.z * ring.f, u, w));
      }
      b.tri(quad[0], quad[1], quad[2]);
      b.tri(quad[0], quad[2], quad[3]);
    }
    for (let q = start; q < b.idx.length; q++) perMat[m].push(b.idx[q]);
  }
  // Head and foot: the cut of the case, inset by the rounding.
  const outline = cs.map((p, i) => new THREE.Vector2(p.x - vn[i].x * RB, p.z - vn[i].z * RB));
  const tris = THREE.ShapeUtils.triangulateShape(outline, []);
  // The front board's own cut (its triangles lie wholly within the board's thickness) wears the cover's material, its uv the cover's
  // first or last row (Dvija, 15 Dec: where the blue arc reaches the foot, the foot edge is blue and glossy too); the rest is plain edge.
  const inFront = (o: THREE.Vector2) => o.y >= T / 2 - B - 1e-4;
  for (const [y, ny] of [
    [H, 1],
    [0, -1],
  ] as const) {
    const base = outline.map((o) => b.v(o.x, y, o.y, 0, ny, 0, faceU(o.x), y / H));
    for (const t of tris) {
      const s = b.idx.length;
      b.tri(base[t[0]], base[t[1]], base[t[2]]);
      const m = t.every((k) => inFront(outline[k])) ? MAT.front : MAT.edge;
      for (let q = s; q < b.idx.length; q++) perMat[m].push(b.idx[q]);
    }
  }
  b.idx = [];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.nrm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
  const all: number[] = [];
  for (let m = 0; m < 5; m++) {
    if (perMat[m].length) geo.addGroup(all.length, perMat[m].length, m);
    all.push(...perMat[m]);
  }
  geo.setIndex(all);
  geo.computeBoundingSphere();
  return geo;
}

/** The page block, inside the case: overhung by the boards on three sides, its spine in the case's. */
function blockGeometry() {
  const x0 = -W / 2 + TS;
  const x1 = W / 2 - OVER;
  const geo = new THREE.BoxGeometry(x1 - x0, H - 2 * OVER, T - 2 * B);
  geo.translate((x0 + x1) / 2, H / 2, 0);
  return geo;
}

let geos: { cover: THREE.BufferGeometry; block: THREE.BufferGeometry } | null = null;
const geometries = () => (geos ??= { cover: caseGeometry(), block: blockGeometry() });

/* ---------- The book ---------- */

/**
 * `coverFront`'s print is mapped 0 to 1
 * across the front cover's face as seen from the front: u from the spine's
 * outer edge (0) to the fore-edge (1), v from the foot (0) to the head (1).
 */
export function workSkin(): BookSkin {
  const m = materials();
  return {
    board: B,
    corner: 0.004,
    coverFront: m.front,
    coverInside: m.inside,
    coverEdge: m.edge,
    backCover: m.back,
    spine: m.spine,
    pageEdge: m.pageEdge,
    pageFace: m.pageFace,
  };
}

export default function WorkBook() {
  const g = geometries();
  const m = materials();
  const coverMats = useMemo(() => [m.front, m.spine, m.back, m.inside, m.edge], [m]);
  return (
    <group>
      <mesh geometry={g.cover} material={coverMats} castShadow receiveShadow />
      <mesh geometry={g.block} material={m.pageEdge} castShadow receiveShadow />
    </group>
  );
}
