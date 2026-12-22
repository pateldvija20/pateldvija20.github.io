import { REACH, SPACING, createField, disturb, sampleParticles, step, type Field, type Pointer } from "./particles.ts";

/**
 * Greenera's bottles. Every bottle rests as its plain white SVG layer: nothing runs, nothing is drawn. When the pointer comes near a bottle it is
 * swapped for particles (particles.ts): the bottle's white silhouette sampled into fine white grains on a canvas laid over the art, while the
 * bottle's own gradient layer (.gr-colour) is switched on underneath. The pointer pushes grains away, which leaves a hole showing the gradient;
 * they stay white and stay inside the bottle's outline (masked by it), then spring home. Once every grain is home and the pointer is away, the SVG white
 * layer is put back and the canvas hidden. Nothing here touches React, and the loop only runs while a grain is away from home.
 *
 * Each bottle's white layer is rasterised once (lazily, with idle prefetch) to a canvas the size of the bottle plus a margin for scattered
 * grains. That canvas is the resting picture of a canvas-mode bottle; a frame restores the dirty rectangle from it, cuts the active grains'
 * home cells out, and draws the active grains where they are.
 */

interface Bottle {
  i: number;
  el: SVGGElement;
  white: SVGGElement;
  colour: SVGGElement;
  /** The bottle's frame-px bounds (white layer's bbox, a little grown). */
  box: { x: number; y: number; w: number; h: number } | null;
  /** The canvas's top-left in frame px (the box less PAD) and its pixels per frame px. */
  ox: number;
  oy: number;
  res: number;
  base: HTMLCanvasElement | null;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  field: Field | null;
  loading: boolean;
  /** "canvas": the SVG white layer is hidden and the canvas shows the bottle. */
  mode: "svg" | "canvas";
  /** The canvas rectangle drawn last frame (x0, y0, x1, y1 in canvas px), to be restored. */
  dirty: [number, number, number, number] | null;
}

export interface FxEnv {
  /** Is this page the one on show (the Work index keeps four pages stacked)? */
  shown: () => boolean;
  reduced: () => boolean;
}

const FW = 1238.5;
const FH = 1601.16;
/** Room round a bottle's box for grains thrown clear of it, in frame px. */
const PAD = 100;
/** The pointer within this of a bottle's box turns it into particles; once away by the larger one (and settled) it turns back. */
/** A grain this close to home (frame px) is drawn solid, as part of the bottle. */
const FADE_HOME = 0.35;
/** A grain this close to home (frame px) but not there yet is drawn as a loose grain while it settles. */
const RETURN_D = 6;
const RETURN_ALPHA = 0.85;
/** A grain away from home shows by its speed (frame px / s): [at least this fast, opacity], fastest first. Slower than the last is not drawn. */
const FLY: [number, number][] = [
  [300, 0.95],
  [150, 0.75],
  [70, 0.45],
  [30, 0.2],
];
const ENTER = REACH + 28;
const LEAVE = REACH + 80;
/** Frame px the pointer may travel in one frame and still count as one stroke (about 12 000 px / s on screen at the book's usual size). */
const JUMP = 420;
const GRAIN = "#F7F8F8";

/**
 * The art's faint paper grain (a filter over the whole SVG: about half the pixels darkened by a 5% grey) does not reach the canvas, which
 * sits above it, so the canvas lays the same speckle over what it has drawn: a small seeded tile, applied "source-atop" so only the white gets it.
 */
let grainTile: HTMLCanvasElement | null = null;
function grainOf(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!grainTile) {
    const t = document.createElement("canvas");
    t.width = t.height = 128;
    const tc = t.getContext("2d");
    if (!tc) return null;
    const img = tc.createImageData(128, 128);
    let a = 1056;
    for (let i = 0; i < 128 * 128; i++) {
      a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
      if (a >>> 24 < 130) img.data.set([127, 127, 127, 13], i * 4);
    }
    tc.putImageData(img, 0, 0);
    grainTile = t;
  }
  return ctx.createPattern(grainTile, "repeat");
}
function speckle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const pat = grainOf(ctx);
  if (!pat) return;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = pat;
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = "source-over";
}

export function attachBottles(svg: SVGSVGElement, host: HTMLElement, env: FxEnv): () => void {
  // The phone sheet's copy is still: plain white bottles.
  if (svg.closest(".sp-fit")) return () => {};
  const bottles: Bottle[] = [];
  svg.querySelectorAll<SVGGElement>("g.gr-bottle").forEach((el) => {
    const white = el.querySelector<SVGGElement>(".gr-white");
    const colour = el.querySelector<SVGGElement>(".gr-colour");
    if (!white || !colour) return;
    bottles.push({ i: Number(el.dataset.bottle), el, white, colour, box: null, ox: 0, oy: 0, res: 0, base: null, canvas: null, ctx: null, field: null, loading: false, mode: "svg", dirty: null });
  });
  if (!bottles.length) return () => {};

  let disposed = false;
  let raf = 0;
  let last = 0;
  let prefetched = false;
  const cur = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, present: false, t: 0, k: 1 };

  const toFrame = (e: PointerEvent): { x: number; y: number; k: number } | null => {
    const m = svg.getScreenCTM();
    if (!m || m.a === 0) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y, k: m.a };
  };
  const boxOf = (b: Bottle) => {
    if (!b.box) {
      const bb = b.white.getBBox();
      if (bb.width > 0) b.box = { x: Math.floor(bb.x) - 1, y: Math.floor(bb.y) - 1, w: Math.ceil(bb.width) + 3, h: Math.ceil(bb.height) + 3 };
    }
    return b.box;
  };
  const near = (b: Bottle, m: number) => {
    const box = boxOf(b);
    return !!box && cur.x >= box.x - m && cur.x <= box.x + box.w + m && cur.y >= box.y - m && cur.y <= box.y + box.h + m;
  };

  /** Pixels per frame px for the canvases: the screen's own, capped so a big bottle stays light. */
  const resFor = (k: number) => Math.min(1.5, Math.max(0.3, k * Math.min(2, window.devicePixelRatio || 1)));

  /** Rasterises the bottle's white layer (once per resolution) and, the first time, samples its particles. */
  async function raster(b: Bottle, k: number): Promise<boolean> {
    const res = resFor(k);
    if (b.base && Math.abs(res - b.res) / b.res < 0.3) return true;
    const box = boxOf(b);
    if (!box) return false;
    const { x, y, w, h } = box;
    const pw = Math.max(1, Math.round(w * res));
    const ph = Math.max(1, Math.round(h * res));
    const ser = new XMLSerializer();
    const defs = svg.querySelector("defs");
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${pw}" height="${ph}">${defs ? ser.serializeToString(defs) : ""}${ser.serializeToString(b.white)}</svg>`;
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
    try {
      await img.decode();
    } catch {
      return false;
    }
    if (disposed) return false;
    const cw = Math.round((w + PAD * 2) * res);
    const ch = Math.round((h + PAD * 2) * res);
    const base = document.createElement("canvas");
    base.width = cw;
    base.height = ch;
    const bx = base.getContext("2d", { willReadFrequently: true });
    if (!bx) return false;
    const inset = Math.round(PAD * res);
    bx.drawImage(img, inset, inset, pw, ph);
    if (!b.field) {
      const px = bx.getImageData(inset, inset, pw, ph).data;
      const alpha = new Uint8Array(pw * ph);
      for (let i = 0, j = 3; i < alpha.length; i++, j += 4) alpha[i] = px[j];
      b.field = createField(sampleParticles(alpha, pw, ph, res, x, y, SPACING, b.i + 1));
    }
    b.base = base;
    b.res = res;
    b.ox = x - inset / res;
    b.oy = y - inset / res;
    if (!b.canvas) {
      const cv = document.createElement("canvas");
      cv.style.cssText = "position:absolute;display:none;pointer-events:none";
      host.appendChild(cv);
      b.canvas = cv;
    }
    b.canvas.width = cw;
    b.canvas.height = ch;
    b.canvas.style.left = `${b.ox}px`;
    b.canvas.style.top = `${b.oy}px`;
    b.canvas.style.width = `${cw / res}px`;
    b.canvas.style.height = `${ch / res}px`;
    b.ctx = b.canvas.getContext("2d");
    return true;
  }

  /** Swaps the bottle's SVG white for its canvas (the gradient layer comes on underneath). */
  function enter(b: Bottle) {
    if (b.mode === "canvas" || !b.base || !b.ctx || !b.canvas || !b.field) return;
    b.ctx.clearRect(0, 0, b.canvas.width, b.canvas.height);
    b.ctx.drawImage(b.base, 0, 0);
    speckle(b.ctx, 0, 0, b.canvas.width, b.canvas.height);
    b.canvas.style.display = "block";
    b.white.style.opacity = "0";
    b.colour.style.opacity = "1";
    b.dirty = null;
    b.mode = "canvas";
  }
  function leave(b: Bottle) {
    if (b.mode === "svg") return;
    b.white.style.removeProperty("opacity");
    b.colour.style.removeProperty("opacity");
    if (b.canvas) b.canvas.style.display = "none";
    b.mode = "svg";
    b.dirty = null;
  }

  /** Redraws what moved: restore the dirty rectangle from the resting picture, cut the active grains' home cells out, draw the grains. */
  function paint(b: Bottle) {
    const f = b.field;
    const ctx = b.ctx;
    if (!f || !ctx || !b.base || !b.canvas) return;
    const s = b.res;
    let d = b.dirty;
    let nd: [number, number, number, number] | null = null;
    if (f.nActive) {
      const m = SPACING * s + 2;
      nd = [(f.minX - b.ox) * s - m, (f.minY - b.oy) * s - m, (f.maxX - b.ox) * s + m, (f.maxY - b.oy) * s + m];
      d = d ? [Math.min(d[0], nd[0]), Math.min(d[1], nd[1]), Math.max(d[2], nd[2]), Math.max(d[3], nd[3])] : nd;
    }
    if (!d) return;
    const x0 = Math.max(0, Math.floor(d[0]));
    const y0 = Math.max(0, Math.floor(d[1]));
    const x1 = Math.min(b.canvas.width, Math.ceil(d[2]));
    const y1 = Math.min(b.canvas.height, Math.ceil(d[3]));
    if (x1 > x0 && y1 > y0) {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
      ctx.drawImage(b.base, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      if (f.nActive) {
        // Cut each active grain's home cell out (snapped to whole pixels so neighbours leave no seams), then draw the grains where they are.
        // Cells overlap (1.5 x spacing, snapped outward to whole pixels): the grains sit on a jittered grid, so exact-size cells leave slivers of
        // white inside the hole. Where a cut cell eats into an untouched neighbour, the still-at-home grain drawn below covers it again.
        const half = SPACING * s * 0.75;
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        ctx.beginPath();
        for (let n = 0; n < f.nActive; n++) {
          const i = f.active[n];
          const cx = (f.hx[i] - b.ox) * s;
          const cy = (f.hy[i] - b.oy) * s;
          const rx = Math.floor(cx - half);
          const ry = Math.floor(cy - half);
          ctx.rect(rx, ry, Math.ceil(cx + half) - rx, Math.ceil(cy + half) - ry);
        }
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = GRAIN;
        // Grains still near home are drawn as big as the cell cut out for them (1.5 x spacing), so a grain nudged a pixel or two leaves no
        // hairline of gradient between rows; pushed grains are smaller, so they read as particles.
        const near = SPACING * s * 1.5;
        const far = SPACING * s * 1.06;
        // Solid when home. Otherwise a grain shows while it is flying and fades as it slows, so the push reads as a
        // spray of white thrown out from the cursor that thins out within about half a second; a grain held away or drifting slowly is not
        // drawn, so the circle under a resting cursor is clear gradient.
        const home2 = FADE_HOME * FADE_HOME;
        const near2 = RETURN_D * RETURN_D;
        // Paths by opacity: [solid at home, returning, then one per FLY speed step], each split into full and edge (partial-coverage) grains.
        const nb = 2 + FLY.length;
        const paths: Path2D[] = [];
        for (let q = 0; q < nb * 2; q++) paths.push(new Path2D());
        for (let n = 0; n < f.nActive; n++) {
          const i = f.active[n];
          const edge = f.a[i] < 235 ? 1 : 0;
          const dx = f.px[i] - f.hx[i];
          const dy = f.py[i] - f.hy[i];
          const d2 = dx * dx + dy * dy;
          const gx = (f.px[i] - b.ox) * s;
          const gy = (f.py[i] - b.oy) * s;
          if (d2 < home2) {
            // Home: snapped like its cut cell, so it puts back exactly the pixels the cut took (no hairlines).
            const o = near / 2;
            const rx = Math.floor(gx - o);
            const ry = Math.floor(gy - o);
            paths[edge].rect(rx, ry, Math.ceil(gx + o) - rx, Math.ceil(gy + o) - ry);
            continue;
          }
          const o = far / 2;
          const v2 = f.vx[i] * f.vx[i] + f.vy[i] * f.vy[i];
          let k = -1;
          for (let j = 0; j < FLY.length; j++) {
            if (v2 >= FLY[j][0] * FLY[j][0]) {
              k = 2 + j;
              break;
            }
          }
          // Nearly home and settling: a loose grain, so the healing edge is a scatter of particles, not a stepped block (Dvija, 10 Dec).
          if (k < 0 && d2 < near2) k = 1;
          if (k < 0) continue;
          paths[k * 2 + edge].rect(gx - o, gy - o, far, far);
        }
        for (let k = 0; k < nb; k++) {
          const alpha = k === 0 ? 1 : k === 1 ? RETURN_ALPHA : FLY[k - 2][1];
          for (let edge = 0; edge < 2; edge++) {
            ctx.globalAlpha = alpha * (edge ? 0.5 : 1);
            ctx.fill(paths[k * 2 + edge]);
          }
        }
        ctx.globalAlpha = 1;
        // Grains stay inside the packaging (Dvija, 10 Dec): whatever was pushed past the bottle's outline is masked away by its own silhouette,
        // so the push only opens the bottle up to its gradient and nothing spills onto the page.
        // destination-in clears everything the source does not cover, so it is clipped to the rectangle being redrawn.
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
        ctx.clip();
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(b.base, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
        ctx.restore();
      }
      speckle(ctx, x0, y0, x1 - x0, y1 - y0);
    }
    b.dirty = nd;
  }

  function frame(now: number) {
    raf = 0;
    if (disposed) return;
    const dt = Math.max(1 / 240, Math.min(0.05, (now - last) / 1000 || 0.016));
    last = now;
    const live = cur.present && env.shown() && !env.reduced();
    // A jump (a pointer that left and came back, a teleporting pen) is not a stroke: it pushes where it lands, not along the way.
    if (Math.hypot(cur.x - cur.px, cur.y - cur.py) > JUMP) {
      cur.px = cur.x;
      cur.py = cur.y;
    }
    const seg: Pointer | null = live ? { x0: cur.px, y0: cur.py, x1: cur.x, y1: cur.y, vx: cur.vx, vy: cur.vy } : null;
    let busy = false;
    for (const b of bottles) {
      if (b.mode !== "canvas" || !b.field) continue;
      if (seg && near(b, REACH)) disturb(b.field, seg);
      step(b.field, seg && near(b, REACH + 40) ? seg : null, dt);
      paint(b);
      if (b.field.nActive) busy = true;
      else if (!live || !near(b, LEAVE)) leave(b);
    }
    cur.px = cur.x;
    cur.py = cur.y;
    const decay = Math.exp(-dt * 9);
    cur.vx *= decay;
    cur.vy *= decay;
    if (busy) raf = requestAnimationFrame(frame);
  }
  const kick = () => {
    if (!raf && !disposed) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  function prefetch(k: number) {
    if (prefetched) return;
    prefetched = true;
    const run = async () => {
      for (const b of bottles) {
        if (disposed) return;
        if (!b.loading && !b.base) {
          b.loading = true;
          await raster(b, k);
          b.loading = false;
        }
        await new Promise((r) => setTimeout(r, 40));
      }
    };
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
    if (ric) ric(() => void run());
    else setTimeout(() => void run(), 400);
  }

  const onMove = (e: PointerEvent) => {
    if (!env.shown() || env.reduced()) {
      cur.present = false;
      for (const b of bottles) if (b.mode === "canvas") {
        b.field?.live.fill(0);
        if (b.field) b.field.nActive = 0;
        leave(b);
      }
      return;
    }
    const p = toFrame(e);
    if (!p) return;
    const inside = p.x >= -LEAVE && p.y >= -LEAVE && p.x <= FW + LEAVE && p.y <= FH + LEAVE;
    if (!inside) {
      cur.present = false;
      kick();
      return;
    }
    prefetch(p.k);
    const t = e.timeStamp;
    if (cur.present && t > cur.t) {
      const s = 1000 / Math.max(4, t - cur.t);
      const vx = (p.x - cur.x) * s;
      const vy = (p.y - cur.y) * s;
      const sp = Math.hypot(vx, vy);
      const cap = sp > 3000 ? 3000 / sp : 1;
      cur.vx = cur.vx * 0.4 + vx * cap * 0.6;
      cur.vy = cur.vy * 0.4 + vy * cap * 0.6;
    } else {
      cur.vx = 0;
      cur.vy = 0;
    }
    if (!cur.present) {
      cur.px = p.x;
      cur.py = p.y;
    }
    cur.x = p.x;
    cur.y = p.y;
    cur.t = t;
    cur.k = p.k;
    cur.present = true;
    for (const b of bottles) {
      if (!near(b, ENTER)) continue;
      if (b.base && b.field) {
        if (b.mode === "svg" && Math.abs(resFor(p.k) - b.res) / b.res >= 0.3 && !b.loading) {
          b.loading = true;
          void raster(b, p.k).then(() => {
            b.loading = false;
          });
        }
        enter(b);
      } else if (!b.loading) {
        b.loading = true;
        void raster(b, p.k).then((ok) => {
          b.loading = false;
          if (ok && !disposed && cur.present && near(b, ENTER)) {
            enter(b);
            kick();
          }
        });
      }
    }
    kick();
  };
  const onLeave = () => {
    cur.present = false;
    kick();
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);

  return () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    for (const b of bottles) {
      leave(b);
      b.canvas?.remove();
    }
  };
}
