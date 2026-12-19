import { useEffect, useRef } from "react";
import "./coffeeSwirl.css";
import { makePalette, onSwirl, swirl, swirlVersion } from "./swirlSettings";


/*
 * Coffee swirls just before the milk and espresso mix, drawn as a dither.
 *
 * Field: three vortices, each with a twist phase  arms*angle + k*ln(r) - rotation,
 * blended by inverse-square distance, domain-warped by low-frequency value noise.
 * The bands are plain sines, blurred once, so their edges fade. Drawn as pure ordered dither (no ASCII): each cell is 3x3
 * pixels, each pixel one coffee colour chosen by an 8x8 Bayer threshold between the two nearest palette steps (Dvija, 14 Dec).
 * Hover pushes a coarse spring field that is added to the sample position.
 */

/*
 * Every look and feel knob (mode, colours, cell size, contrast, speed, cursor) lives in swirlSettings.ts; the swirl lab (tools/swirl-lab, its own server) edits it live.
 */
// dither
const BAYER = (() => {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const s = n * 2;
    const next: number[][] = Array.from({ length: s }, () => new Array(s).fill(0));
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    m = next;
  }
  const out = new Float32Array(64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[y * 8 + x] = (m[y][x] + 0.5) / 64;
  return out;
})();

// value noise (lattice 64x64, wrapped)
const LAT = (() => {
  const a = new Float32Array(64 * 64);
  let s = 1337;
  for (let i = 0; i < a.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    a[i] = s / 4294967296;
  }
  return a;
})();
function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const x0 = ix & 63;
  const x1 = (ix + 1) & 63;
  const y0 = (iy & 63) << 6;
  const y1 = ((iy + 1) & 63) << 6;
  const a = LAT[y0 + x0] + (LAT[y0 + x1] - LAT[y0 + x0]) * fx;
  const b = LAT[y1 + x0] + (LAT[y1 + x1] - LAT[y1 + x0]) * fx;
  return a + (b - a) * fy;
}

interface Vortex {
  fx: number; // centre, fraction of width / height
  fy: number;
  arms: number;
  k: number; // log-spiral tightness
  spin: number; // rad/s, one turn is several minutes
  ex: number; // ellipse stretch
  ang: number; // ellipse angle
  phase: number;
  core: number; // espresso core radius, unit
}

const TALL: Vortex[] = [
  { fx: 0.4, fy: 0.25, arms: 3, k: 7.5, spin: 0.026, ex: 1.18, ang: 0.5, phase: 0.4, core: 0.05 },
  { fx: 0.68, fy: 0.58, arms: 2, k: -6.5, spin: -0.021, ex: 1.12, ang: -0.6, phase: 2.1, core: 0.042 },
  { fx: 0.33, fy: 0.86, arms: 3, k: 7, spin: 0.018, ex: 0.88, ang: 1.1, phase: 4.0, core: 0.048 },
];
const WIDE: Vortex[] = [
  { ...TALL[0], fx: 0.2, fy: 0.5 },
  { ...TALL[1], fx: 0.52, fy: 0.42 },
  { ...TALL[2], fx: 0.82, fy: 0.58 },
];
const NV = 3;

export default function CoffeeSwirl() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let W = 0;
    let H = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let unit = 1;
    let vortices: Vortex[] = TALL;

    // static per-cell data
    let px = new Float32Array(0); // unit coords of cell centre
    let py = new Float32Array(0);
    let baseR = new Float32Array(0); // NV per cell: r, ln r, angle
    let baseL = new Float32Array(0);
    let baseT = new Float32Array(0);
    let field = new Float32Array(0);
    let soft = new Float32Array(0);
    // spring field
    let dx = new Float32Array(0);
    let dy = new Float32Array(0);
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let tx = new Float32Array(0);
    let ty = new Float32Array(0);
    let buckets: Int32Array[] = [];
    let counts = new Int32Array(0);
    let CELL = swirl.cell;
    let palette: string[] = [];
    let paletteFor = -1;
    let builtSub = 0;
    let builtSteps = 0;
    function ensureBuckets() {
      if (paletteFor !== swirlVersion()) {
        palette = makePalette(swirl.stops, Math.max(2, swirl.steps));
        paletteFor = swirlVersion();
      }
      const sub = swirl.mode === "dither" ? swirl.sub : 1;
      if (builtSub !== sub || builtSteps !== palette.length || buckets.length === 0 || buckets[0].length !== cols * rows * sub * sub) {
        buckets = palette.map(() => new Int32Array(cols * rows * sub * sub));
        counts = new Int32Array(palette.length);
        builtSub = sub;
        builtSteps = palette.length;
      }
    }
    let active = false;

    let t = 0;
    let running = false;
    let raf = 0;
    let lastTs = 0;
    let acc = 0;
    let onScreen = true;

    const smooth = (a: number, b: number, x: number) => {
      const u = x < a ? 0 : x > b ? 1 : (x - a) / (b - a);
      return u * u * (3 - 2 * u);
    };

    // polar coordinates around vortex v at unit position (x, y), after static warp
    function polar(v: Vortex, x: number, y: number, out: number[]) {
      const wx = (noise(x * 2.3 + 7.1, y * 2.3 + 1.7) - 0.5) * 0.11;
      const wy = (noise(x * 2.3 + 19.4, y * 2.3 + 11.3) - 0.5) * 0.11;
      let rx = x + wx - v.fx * (W / unit);
      let ry = y + wy - v.fy * (H / unit);
      const c = Math.cos(v.ang);
      const s = Math.sin(v.ang);
      const ux = (rx * c + ry * s) * v.ex;
      const uy = -rx * s + ry * c;
      rx = ux;
      ry = uy;
      const r = Math.sqrt(rx * rx + ry * ry) + 1e-4;
      out[0] = r;
      out[1] = Math.log(r);
      out[2] = Math.atan2(ry, rx);
    }

    const tmp = [0, 0, 0];

    function build() {
      W = wrap!.clientWidth;
      H = wrap!.clientHeight;
      if (W < 2 || H < 2) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      CELL = swirl.cell;
      canvas!.width = Math.round(W * dpr);
      canvas!.height = Math.round(H * dpr);
      cols = Math.ceil(W / CELL);
      rows = Math.ceil(H / CELL);
      unit = Math.sqrt(W * H);
      vortices = W / H > 1.2 ? WIDE : TALL;
      const n = cols * rows;
      px = new Float32Array(n);
      py = new Float32Array(n);
      baseR = new Float32Array(n * NV);
      baseL = new Float32Array(n * NV);
      baseT = new Float32Array(n * NV);
      field = new Float32Array(n);
      soft = new Float32Array(n);
      dx = new Float32Array(n);
      dy = new Float32Array(n);
      vx = new Float32Array(n);
      vy = new Float32Array(n);
      tx = new Float32Array(n);
      ty = new Float32Array(n);
      buckets = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const x = ((c + 0.5) * CELL) / unit;
          const y = ((r + 0.5) * CELL) / unit;
          px[i] = x;
          py[i] = y;
          for (let v = 0; v < NV; v++) {
            polar(vortices[v], x, y, tmp);
            baseR[i * NV + v] = tmp[0];
            baseL[i * NV + v] = tmp[1];
            baseT[i * NV + v] = tmp[2];
          }
        }
      }
      active = false;
      return true;
    }

    const rr = [0, 0, 0];
    const ll = [0, 0, 0];
    const tt = [0, 0, 0];

    function computeField() {
      const n = cols * rows;
      const breath = 1 + 0.28 * Math.sin(t * 0.33);
      const ox = t * 0.028;
      const oy = -t * 0.021;
      const fx2 = -t * 0.05;
      const fy2 = t * 0.037;
      for (let i = 0; i < n; i++) {
        const ddx = dx[i];
        const ddy = dy[i];
        let x = px[i];
        let y = py[i];
        if (ddx > 0.12 || ddx < -0.12 || ddy > 0.12 || ddy < -0.12) {
          x += ddx / unit;
          y += ddy / unit;
          for (let v = 0; v < NV; v++) {
            polar(vortices[v], x, y, tmp);
            rr[v] = tmp[0];
            ll[v] = tmp[1];
            tt[v] = tmp[2];
          }
        } else {
          for (let v = 0; v < NV; v++) {
            rr[v] = baseR[i * NV + v];
            ll[v] = baseL[i * NV + v];
            tt[v] = baseT[i * NV + v];
          }
        }
        const warp = (noise(x * 3.4 + ox + 40, y * 3.4 + oy + 9) - 0.5) * 6 * breath * swirl.warp;
        const fil = noise(x * 9 + fx2 + 71, y * 9 + fy2 + 5) - 0.5;
        let ws = 0;
        let ms = 0;
        for (let v = 0; v < NV; v++) {
          const vt = vortices[v];
          const r = rr[v];
          const q = 1 / (r * r + 0.012);
          const w = q * q;
          const phase = vt.arms * tt[v] + vt.k * ll[v] - vt.spin * t + vt.phase + warp * (0.7 + 0.15 * v);
          const s = Math.sin(phase);
          let b = 0.5 + 0.5 * s; // a plain sine: soft, faded band edges (Dvija, 14 Dec: the edges were too strict)
          // alternate cream and caramel ribbons along the spiral
          b *= 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(0.5 * vt.k * ll[v] + warp * 0.5 + vt.phase));
          b = 0.04 + 0.96 * b;
          // espresso core, and a slow fade-out far from the centre
          b *= smooth(vt.core * 0.7, vt.core * 2.4, r);
          ws += w;
          ms += w * b;
        }
        let m = ms / ws;
        m += fil * 0.55 * m * (1 - m) * 4 * 0.5;
        field[i] = m < 0 ? 0 : m > 1 ? 1 : m;
      }
      // One 3×3 box blur, so every band fades into the next instead of stopping at a line.
      if (!swirl.blur) return;
      soft.set(field);
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          const i = r * cols + c;
          field[i] =
            (soft[i - cols - 1] + soft[i - cols] + soft[i - cols + 1] + soft[i - 1] + soft[i] * 2 + soft[i + 1] + soft[i + cols - 1] + soft[i + cols] + soft[i + cols + 1]) / 10;
        }
      }
    }

    function draw() {
      computeField();
      ensureBuckets();
      counts.fill(0);
      const g = ctx!;
      const P = palette.length;
      const lo = swirl.lo;
      const span = Math.max(0.01, swirl.hi - swirl.lo);
      const mode = swirl.mode;
      const SUB = mode === "dither" ? swirl.sub : 1;
      const SS = SUB * SUB;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const m0 = (field[i] - lo) / span;
          const m = m0 < 0 ? 0 : m0 > 1 ? 1 : m0;
          if (mode !== "dither") {
            // one entry per cell; the colour follows the field, the mark (character or dot) is chosen when drawing
            const pal = Math.min(P - 1, Math.round(m * (P - 1)));
            buckets[pal][counts[pal]++] = i;
            continue;
          }
          const v = m * (P - 1);
          const base = Math.floor(v);
          const frac = v - base;
          for (let sy = 0; sy < SUB; sy++) {
            const brow = ((r * SUB + sy) & 7) << 3;
            for (let sx = 0; sx < SUB; sx++) {
              const pal = Math.min(P - 1, base + (frac > BAYER[brow + ((c * SUB + sx) & 7)] ? 1 : 0));
              buckets[pal][counts[pal]++] = i * SS + sy * SUB + sx;
            }
          }
        }
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (mode !== "dither") {
        g.fillStyle = swirl.background;
        g.fillRect(0, 0, W, H);
      }
      const PX = CELL / SUB;
      const chars = swirl.chars || " ";
      const nc = chars.length;
      if (mode === "ascii") {
        g.font = `${Math.round(CELL * 1.35)}px ui-monospace, Menlo, monospace`;
        g.textAlign = "center";
        g.textBaseline = "middle";
      }
      const dotMax = (CELL / 2) * Math.SQRT2 * swirl.dot;
      for (let p = 0; p < P; p++) {
        const cnt = counts[p];
        if (!cnt) continue;
        g.fillStyle = palette[p];
        const idx = buckets[p];
        if (mode === "dither") {
          for (let k = 0; k < cnt; k++) {
            const code = idx[k];
            const i = (code / SS) | 0;
            const s4 = code - i * SS;
            const c = i % cols;
            const r = (i / cols) | 0;
            // a hair of overlap so no seams show between pixels at fractional device scales
            g.fillRect(c * CELL + (s4 % SUB) * PX, r * CELL + ((s4 / SUB) | 0) * PX, PX + 0.35, PX + 0.35);
          }
        } else if (mode === "ascii") {
          for (let k = 0; k < cnt; k++) {
            const i = idx[k];
            const m0 = (field[i] - lo) / span;
            const m = m0 < 0 ? 0 : m0 > 1 ? 1 : m0;
            const ch = chars[Math.min(nc - 1, Math.floor(m * nc))];
            if (ch === " ") continue;
            g.fillText(ch, (i % cols) * CELL + CELL / 2, ((i / cols) | 0) * CELL + CELL / 2);
          }
        } else {
          g.beginPath();
          for (let k = 0; k < cnt; k++) {
            const i = idx[k];
            const m0 = (field[i] - lo) / span;
            const m = m0 < 0 ? 0 : m0 > 1 ? 1 : m0;
            const rad = Math.sqrt(m) * dotMax;
            if (rad < 0.25) continue;
            const x = (i % cols) * CELL + CELL / 2;
            const y = ((i / cols) | 0) * CELL + CELL / 2;
            g.moveTo(x + rad, y);
            g.arc(x, y, rad, 0, Math.PI * 2);
          }
          g.fill();
        }
      }
    }

    // The finger's push carries on a moment and stops: the swirl stays where it was dragged (Dvija, 14 Dec: hover manipulates the
    // swirl and it does not come back). No pull back to zero; only the motion damps, with a little smoothing while it moves.
    function stepSprings() {
      if (!active) return;
      const DAMP = swirl.glide;
      const DIFF = 0.08;
      const MAX = swirl.maxDrag; // design px: how far a spot can be dragged from where it started
      const K = swirl.spring; // 0: the smear stays where it was dragged
      tx.set(dx);
      ty.set(dy);
      let energy = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const l = c > 0 ? i - 1 : i;
          const rt = c < cols - 1 ? i + 1 : i;
          const u = r > 0 ? i - cols : i;
          const d = r < rows - 1 ? i + cols : i;
          vx[i] = (vx[i] - tx[i] * K) * DAMP;
          vy[i] = (vy[i] - ty[i] * K) * DAMP;
          const moving = Math.abs(vx[i]) + Math.abs(vy[i]);
          const k = moving > 0.01 ? DIFF : 0;
          let nx = tx[i] + vx[i] + ((tx[l] + tx[rt] + tx[u] + tx[d]) * 0.25 - tx[i]) * k;
          let ny = ty[i] + vy[i] + ((ty[l] + ty[rt] + ty[u] + ty[d]) * 0.25 - ty[i]) * k;
          const m = Math.hypot(nx, ny);
          if (m > MAX) {
            nx *= MAX / m;
            ny *= MAX / m;
          }
          dx[i] = nx;
          dy[i] = ny;
          if (moving < 0.004) vx[i] = vy[i] = 0;
          energy += moving;
        }
      }
      if (energy < 0.3 && (K === 0 || energy < 0.05)) {
        if (K > 0) {
          dx.fill(0);
          dy.fill(0);
        }
        vx.fill(0);
        vy.fill(0);
        active = false;
      }
    }

    function loop(ts: number) {
      raf = requestAnimationFrame(loop);
      const dt = ts - lastTs;
      lastTs = ts;
      acc += dt;
      const step = 1000 / swirl.fps;
      if (acc < step - 2) return;
      t += (Math.min(acc, 100) / 1000) * swirl.speed;
      acc = 0;
      stepSprings();
      draw();
    }

    function shouldRun() {
      return !reduce.matches && onScreen && !document.hidden && cols > 0;
    }
    function sync() {
      const want = shouldRun();
      if (want && !running) {
        running = true;
        lastTs = performance.now();
        acc = 0;
        raf = requestAnimationFrame(loop);
      } else if (!want && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    }

    function renderStatic() {
      if (cols > 0 && reduce.matches) {
        t = 14;
        draw();
      }
    }

    function resize() {
      if (!build()) return;
      if (reduce.matches) renderStatic();
      else draw();
      sync();
    }

    // pointer wake
    let lastX = 0;
    let lastY = 0;
    let hasLast = false;
    const MAXD = 38;
    function onMove(e: PointerEvent) {
      if (reduce.matches || cols === 0) return;
      const rect = canvas!.getBoundingClientRect();
      if (rect.width === 0) return;
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
        hasLast = false;
        return;
      }
      const sx = W / rect.width;
      const sy = H / rect.height;
      const x = (e.clientX - rect.left) * sx;
      const y = (e.clientY - rect.top) * sy;
      if (!hasLast) {
        lastX = x;
        lastY = y;
        hasLast = true;
        return;
      }
      let mx = x - lastX;
      let my = y - lastY;
      lastX = x;
      lastY = y;
      const RADIUS = swirl.radius;
      const GAIN = swirl.strength;
      const sp = Math.sqrt(mx * mx + my * my);
      if (sp < 0.3) return;
      const cap = 28;
      if (sp > cap) {
        mx *= cap / sp;
        my *= cap / sp;
      }
      const c0 = Math.max(0, Math.floor((x - RADIUS) / CELL));
      const c1 = Math.min(cols - 1, Math.ceil((x + RADIUS) / CELL));
      const r0 = Math.max(0, Math.floor((y - RADIUS) / CELL));
      const r1 = Math.min(rows - 1, Math.ceil((y + RADIUS) / CELL));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const ddx = (c + 0.5) * CELL - x;
          const ddy = (r + 0.5) * CELL - y;
          const d2 = (ddx * ddx + ddy * ddy) / (RADIUS * RADIUS);
          if (d2 >= 1) continue;
          const f = (1 - d2) * (1 - d2);
          const i = r * cols + c;
          // sample position is cell + disp, so negative disp drags the pattern along the finger
          vx[i] -= mx * GAIN * f;
          vy[i] -= my * GAIN * f;
          const mag = Math.hypot(vx[i], vy[i]);
          if (mag > MAXD * 0.2) {
            vx[i] *= (MAXD * 0.2) / mag;
            vy[i] *= (MAXD * 0.2) / mag;
          }
        }
      }
      active = true;
    }

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    });
    io.observe(wrap);
    const onVis = () => sync();
    document.addEventListener("visibilitychange", onVis);
    const onReduce = () => {
      if (reduce.matches) {
        dx.fill(0);
        dy.fill(0);
        vx.fill(0);
        vy.fill(0);
        active = false;
        renderStatic();
      } else draw();
      sync();
    };
    reduce.addEventListener("change", onReduce);
    // On the window, not the canvas: the swirl column takes no pointer events (the 3D cup and the panel sit over it).
    window.addEventListener("pointermove", onMove, { passive: true });
    // Tuner edits: a new cell size needs the grid rebuilt; anything else shows on the next frame (or now, if the loop is paused).
    const offSwirl = onSwirl(() => {
      if (swirl.cell !== CELL) resize();
      else if (!running && cols > 0) draw();
    });
    resize();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduce.removeEventListener("change", onReduce);
      window.removeEventListener("pointermove", onMove);
      offSwirl();
    };
  }, []);

  return (
    <div className="coffee-swirl" ref={wrapRef}>
      <canvas className="coffee-swirl__canvas" ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
