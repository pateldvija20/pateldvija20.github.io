import { useEffect, useId, useRef } from "react";
import type { CSSProperties } from "react";

/**
 * A 3D metal intro card (Figma 193:33522, 630 × 384). It tilts toward the cursor and the light moves across the metal with
 * it; with the cursor away it drifts on its own. Three finishes: titanium, chrome, and mesh (blurred colour shapes that
 * flow and lean with the card).
 *
 * One light for everything: where the cursor points is where the light hits. The metal shows it the way brushed metal does,
 * as a highlight stretched across the grain, a soft wide reflection, and shade falling away from it. The ripples and the
 * embossed text are lit from the same spot, so nothing disagrees about where the light is.
 *
 * Ripples: each click sends out one ring, and a moving cursor leaves small faint ones. A ring's slopes brighten or darken
 * the metal under them (they never paint over it), most strongly inside the highlight, so a crest flashes as it passes
 * through the shine. On the mesh, a ring also bends the colours under it, like looking through water.
 *
 * The motion writes CSS variables straight onto the card each frame, so React never re-renders while it moves.
 */
export type MetalFinish = "titanium" | "chrome" | "mesh";

export type MetalCardProps = {
  finish: MetalFinish;
  /** The mesh finish's base colour. */
  tint: string;
  /** The mesh finish's wave colour. */
  wave: string;
  /** The most the card leans, in degrees. */
  tilt: number;
  /** Drift on its own while the cursor is away. */
  drift: boolean;
  /** Rings spread from the cursor and catch the light. */
  ripple: boolean;
  role: string;
};

// @lab-defaults
const DEFAULTS = {
  finish: "titanium",
  tint: "#ff5a3c",
  wave: "#ff7ab8",
  tilt: 14,
  drift: true,
  ripple: true,
  role: "Product Designer",
};
// @lab-end

type FinishLook = {
  /** The metal's own tone: soft and low in contrast; the light does the rest. */
  base: string;
  /** The text where the light hits it, and away from it. */
  ink: string;
  inkDim: string;
  /** The letters' edges: raised (lit above, shadow below) or engraved (the other way round). */
  emboss: string;
  /** How strong the brushed grain is. */
  grain: number;
  /** The soft, wide reflection that slides across. */
  sheen: number;
  /** The highlight: strength, and its shape (wide and thin across the grain on brushed metal, round on a coated card). */
  spec: number;
  specShape: string;
  /** How much the metal darkens away from the light. */
  falloff: number;
  /** How strongly the ripples show: an overlay pushes harder on bright colours, so light finishes take less. */
  ripple: number;
};

const RAISED = "drop-shadow(0 -0.5px 0 rgba(253, 254, 255, 0.3)) drop-shadow(0 1px 0.5px rgba(11, 11, 11, 0.55))";

const FINISHES: Record<MetalFinish, (tint: string) => FinishLook> = {
  titanium: () => ({
    base: "linear-gradient(160deg, #4a4e55 0%, #36393f 42%, #2b2e33 72%, #3b3e44 100%)",
    ink: "#f2f3f5",
    inkDim: "#b4b8be",
    emboss: RAISED,
    grain: 0.2,
    sheen: 0.12,
    spec: 0.34,
    specShape: "ellipse 90% 20%",
    falloff: 0.38,
    ripple: 1,
  }),
  chrome: () => ({
    base: "linear-gradient(160deg, #e6e8eb 0%, #bfc3c8 40%, #d3d6da 62%, #a9adb3 100%)",
    ink: "#45474b",
    inkDim: "#26272a",
    // Engraved: the cut's lower lip catches the light, its upper wall is in shade.
    emboss: "drop-shadow(0 1px 0 rgba(253, 254, 255, 0.6)) drop-shadow(0 -0.5px 0 rgba(27, 28, 29, 0.3))",
    grain: 0.26,
    sheen: 0.3,
    spec: 0.55,
    specShape: "ellipse 90% 18%",
    falloff: 0.26,
    ripple: 0.6,
  }),
  mesh: (tint) => ({
    base: `linear-gradient(160deg, ${tint}, ${tint})`,
    ink: "#fdfeff",
    inkDim: `color-mix(in oklab, #fdfeff 86%, ${tint})`,
    emboss: "drop-shadow(0 -0.5px 0 rgba(253, 254, 255, 0.25)) drop-shadow(0 1px 0.5px rgba(11, 11, 11, 0.2))",
    // Richer (Dvija, 19 Dec): less pale mixed into the colours, a little more shade, so the mesh reads saturated, not pastel.
    grain: 0.08,
    sheen: 0.06,
    spec: 0.14,
    specShape: "ellipse 60% 60%",
    falloff: 0.14,
    ripple: 0.45,
  }),
};

/** Brushed grain: noise stretched long down the card and fine across it, so it reads as uneven brush strokes, not ruled lines. */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85 0.008' numOctaves='2' seed='7'/%3E%3CfeColorMatrix values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";

const CSS = `
.mc-wrap {
  container-type: inline-size;
  width: 100%;
  max-width: 630px;
  perspective: 1100px;
  touch-action: pan-y;
}
.mc-card {
  --mc-rx: 0deg;
  --mc-ry: 0deg;
  --mc-px: 50%;
  --mc-py: 50%;
  --mc-nx: 0;
  --mc-ny: 0;
  --mc-fa: 0;
  --mc-fb: 0;
  --mc-radius: 3.8cqw;
  position: relative;
  aspect-ratio: 630 / 384;
  border-radius: var(--mc-radius);
  transform: rotateX(var(--mc-rx)) rotateY(var(--mc-ry));
  will-change: transform;
}
.mc-face {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  isolation: isolate;
  background: var(--mc-base);
  /* A slight contact shadow, and a soft one that falls away from the lean. Warm, low opacity. */
  box-shadow:
    0 1px 2px rgba(45, 38, 32, 0.18),
    calc(var(--mc-nx) * -14px) calc(16px - var(--mc-ny) * 8px) 36px -14px rgba(45, 38, 32, 0.34);
}
.mc-layer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}
/* Mesh: blurred colour shapes over the base colour. Each drifts on its own (--mc-fa, --mc-fb) and leans against the tilt
   by a different amount, so they slide past each other and the colours keep blending. Every edge is soft. */
.mc-mesh {
  position: absolute;
  inset: 0;
}
.mc-blob {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  will-change: transform;
}
.mc-wave {
  left: -32%;
  top: -86%;
  width: 165%;
  height: 142%;
  background: linear-gradient(100deg, var(--mc-wave) 15%, color-mix(in oklab, var(--mc-wave) 90%, #fdfeff) 90%);
  filter: blur(3.2cqw) saturate(1.15);
  /* The top-left corner stays the base colour: the wave rises in from the left edge, as in the Figma reference. */
  -webkit-mask-image: linear-gradient(128deg, rgba(11, 11, 11, 0) 22%, rgba(11, 11, 11, 1) 46%);
  mask-image: linear-gradient(128deg, rgba(11, 11, 11, 0) 22%, rgba(11, 11, 11, 1) 46%);
  transform:
    translate(calc(var(--mc-nx) * -5% + var(--mc-fa) * 3%), calc(var(--mc-ny) * -7% + var(--mc-fb) * 5%))
    rotate(calc(-10deg + var(--mc-fa) * 4deg));
}
.mc-glow {
  right: -12%;
  top: -18%;
  width: 52%;
  height: 70%;
  background: color-mix(in oklab, var(--mc-wave) 80%, #fdfeff);
  filter: blur(6cqw) saturate(1.15);
  opacity: 0.6;
  transform: translate(calc(var(--mc-nx) * 8% + var(--mc-fb) * 6%), calc(var(--mc-ny) * 6% + var(--mc-fa) * 5%));
}
.mc-light {
  left: -14%;
  bottom: -26%;
  width: 46%;
  height: 72%;
  background: color-mix(in oklab, var(--mc-tint) 80%, #ffd2a6);
  filter: blur(6cqw) saturate(1.15);
  opacity: 0.6;
  transform: translate(calc(var(--mc-nx) * -9% - var(--mc-fb) * 6%), calc(var(--mc-ny) * -6% + var(--mc-fa) * 4%));
}
.mc-deep {
  left: 36%;
  bottom: -30%;
  width: 40%;
  height: 60%;
  background: color-mix(in oklab, var(--mc-tint) 72%, #6b0d00);
  filter: blur(6cqw) saturate(1.15);
  opacity: 0.8;
  transform: translate(calc(var(--mc-nx) * 7% + var(--mc-fa) * 8%), calc(var(--mc-ny) * 4%));
}
/* Brushed grain, blended into the metal so it lightens and darkens what is there. */
.mc-grain {
  opacity: var(--mc-grain);
  background-image: ${GRAIN};
  background-size: 320px 320px;
  mix-blend-mode: overlay;
}
/* Shade: the metal darkens gently away from the light, which gives it depth. */
.mc-shade {
  background: radial-gradient(
    ellipse 120% 110% at var(--mc-px) var(--mc-py),
    rgba(11, 11, 11, 0) 35%,
    rgba(11, 11, 11, var(--mc-falloff)) 100%
  );
}
/* The soft, wide reflection: a broad band that slides the opposite way to the cursor, as a reflection does. */
.mc-sheen {
  background: linear-gradient(
    105deg,
    rgba(253, 254, 255, 0) 30%,
    rgba(253, 254, 255, var(--mc-sheen)) 50%,
    rgba(253, 254, 255, 0) 70%
  );
  background-size: 260% 100%;
  background-position: calc(100% - var(--mc-px)) 0;
  mix-blend-mode: screen;
}
/* The ripples' light and shade, drawn each frame on a small canvas, stretched smooth and blended into the metal. */
.mc-ripple {
  display: block;
  width: 100%;
  height: 100%;
  filter: blur(0.25cqw);
  opacity: var(--mc-ripple);
  mix-blend-mode: overlay;
}
/* The highlight: where the light hits. On brushed metal it stretches across the grain, so it is wide and thin. */
.mc-spec {
  background: radial-gradient(
    var(--mc-spec-shape) at var(--mc-px) var(--mc-py),
    rgba(253, 254, 255, var(--mc-spec)) 0%,
    rgba(253, 254, 255, calc(var(--mc-spec) * 0.35)) 35%,
    rgba(253, 254, 255, 0) 70%
  );
  mix-blend-mode: screen;
}
/* A bevelled edge: lit on top, shaded underneath. */
.mc-edge {
  box-shadow:
    inset 0 0 0 1px rgba(253, 254, 255, 0.14),
    inset 0 1px 0 rgba(253, 254, 255, 0.3),
    inset 0 -1px 0 rgba(11, 11, 11, 0.3);
}
/* The text sits on the surface, embossed: its face takes the same highlight as the metal (brightest where the light is),
   and its edges catch the light on one side and shade on the other. */
.mc-content {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  padding: 6.35cqw;
  background: radial-gradient(ellipse 85% 75% at var(--mc-px) var(--mc-py), var(--mc-ink) 0%, var(--mc-ink-dim) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: var(--mc-emboss);
  pointer-events: none;
}
.mc-content p { margin: 0; line-height: normal; overflow-wrap: anywhere; }
.mc-hello {
  align-self: stretch;
  font: 600 5.08cqw "DM Sans", ui-sans-serif, system-ui, sans-serif;
  font-variation-settings: "opsz" 14;
}
.mc-sub {
  width: 47.6cqw;
  font: italic 500 2.22cqw "DM Mono", ui-monospace, monospace;
}
.mc-role {
  font: 500 10.16cqw "Roboto Slab", Georgia, serif;
  text-transform: capitalize;
  text-align: right;
}
@media (prefers-reduced-motion: reduce) {
  .mc-card { transform: none; }
}
`;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** The ripple grid: about a quarter of the card's 630 × 384, stretched smooth over it. */
const GW = 160;
const GH = 98;

/** One ring: where it started, when, how big and how fast it travels (grid cells a second). */
type Ring = { x: number; y: number; t0: number; amp: number; width: number; speed: number; life: number };
const MAX_RINGS = 14;

export default function MetalCard(props: Partial<MetalCardProps>) {
  const p = { ...DEFAULTS, ...props } as MetalCardProps;
  const look = (FINISHES[p.finish] ?? FINISHES.titanium)(p.tint);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLCanvasElement>(null);
  const meshRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);
  // An id for the bending filter that is safe inside url(#...).
  const filterId = "mc-bend-" + useId().replace(/[^a-zA-Z0-9]/g, "");
  // The loop reads these each frame, so changing them never restarts it.
  const tiltRef = useRef(p.tilt);
  const driftRef = useRef(p.drift);
  const rippleOnRef = useRef(p.ripple);
  const specShapeRef = useRef(look.specShape);
  tiltRef.current = p.tilt;
  driftRef.current = p.drift;
  rippleOnRef.current = p.ripple;
  specShapeRef.current = look.specShape;

  useEffect(() => {
    const wrap = wrapRef.current;
    const card = cardRef.current;
    if (!wrap || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let target = { x: 0, y: 0 };
    let now = { x: 0, y: 0 };
    let hover = false;
    let raf = 0;
    let visible = true;
    const start = performance.now();
    // The mesh's own flow: a phase that runs while drifting is on, and holds still when it is off.
    let phase = 0;
    let last = start;

    const canvas = rippleRef.current;
    const ctx = canvas ? canvas.getContext("2d") : null;
    if (canvas) {
      canvas.width = GW;
      canvas.height = GH;
    }
    const img = ctx ? ctx.createImageData(GW, GH) : null;
    const sx = new Float32Array(GW * GH);
    const sy = new Float32Array(GW * GH);
    // The mesh's bend: a small picture whose red says how far to push each point sideways and green how far up or down
    // (mid-grey: not at all), handed to an SVG displacement filter on the mesh each frame a ring is out.
    const bendCanvas = document.createElement("canvas");
    bendCanvas.width = GW;
    bendCanvas.height = GH;
    const bendCtx = bendCanvas.getContext("2d");
    const bendImg = bendCtx ? bendCtx.createImageData(GW, GH) : null;
    let bending = false;
    let rings: Ring[] = [];
    let drawn = false;
    let lastDrop = { x: -99, y: -99 };
    let lastClick = -1e9;

    const toGrid = (e: PointerEvent) => {
      const r = card.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * GW, y: ((e.clientY - r.top) / r.height) * GH };
    };
    const canRipple = () => rippleOnRef.current && !reduce.matches && !!ctx;
    const addRing = (ring: Ring) => {
      rings.push(ring);
      if (rings.length > MAX_RINGS) rings = rings.slice(-MAX_RINGS);
    };

    // Each ring is one smooth crest travelling outward, fading as it spreads. Its slope (which way the surface tips) is
    // worked out exactly, so a click makes exactly one ring: no trailing rings, no echoes off the edges.
    const slopes = (t: number) => {
      sx.fill(0);
      sy.fill(0);
      for (const ring of rings) {
        const age = (t - ring.t0) / 1000;
        const radius = ring.speed * age;
        const fade = Math.exp(-age / ring.life);
        const w = ring.width;
        const reach = 3 * w;
        const x0 = Math.max(1, Math.floor(ring.x - radius - reach));
        const x1 = Math.min(GW - 2, Math.ceil(ring.x + radius + reach));
        const y0 = Math.max(1, Math.floor(ring.y - radius - reach));
        const y1 = Math.min(GH - 2, Math.ceil(ring.y + radius + reach));
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const dx = x - ring.x;
            const dy = y - ring.y;
            const r = Math.sqrt(dx * dx + dy * dy) || 1e-3;
            const d = (r - radius) / w;
            if (d > 3 || d < -3) continue;
            // The crest's height is amp · e^(−d²), thinning as the ring grows; this is its slope along the radius.
            const spread = 1 / Math.sqrt(1 + radius / 12);
            const dh = ring.amp * fade * spread * Math.exp(-d * d) * ((-2 * d) / w);
            const i = y * GW + x;
            sx[i] += (dh * dx) / r;
            sy[i] += (dh * dy) / r;
          }
        }
      }
    };

    // Light the ripples from the same spot as the highlight. Only the change from a flat surface is drawn, as a lighten or
    // darken blended into the metal: slopes tipped toward the light brighten, with a sharp glint where they mirror it
    // straight back; slopes tipped away darken. Strongest inside the highlight, faint elsewhere, as on real metal.
    const shade = (lx: number, ly: number) => {
      if (!img) return;
      const data = img.data;
      const lz = GW * 0.55;
      const wideX = GW * 0.55;
      const wideY = GH * (specShapeRef.current.includes("60%") ? 0.55 : 0.3);
      for (let y = 1; y < GH - 1; y++) {
        for (let x = 1; x < GW - 1; x++) {
          const i = y * GW + x;
          const o = i * 4;
          const gx = sx[i];
          const gy = sy[i];
          if (gx * gx + gy * gy < 1e-6) {
            data[o + 3] = 0;
            continue;
          }
          const nInv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
          const nx = -gx * nInv;
          const ny = -gy * nInv;
          const nz = nInv;
          let ldx = lx - x;
          let ldy = ly - y;
          let ldz = lz;
          const lInv = 1 / Math.sqrt(ldx * ldx + ldy * ldy + ldz * ldz);
          ldx *= lInv;
          ldy *= lInv;
          ldz *= lInv;
          const diffuse = nx * ldx + ny * ldy + nz * ldz - ldz;
          let hx = ldx;
          let hy = ldy;
          let hz = ldz + 1;
          const hInv = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz);
          hx *= hInv;
          hy *= hInv;
          hz *= hInv;
          const glint = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 48) - Math.pow(hz, 48);
          const ex = (x - lx) / wideX;
          const ey = (y - ly) / wideY;
          const inLight = 0.3 + 0.7 * Math.exp(-(ex * ex + ey * ey));
          const v = (diffuse * 1.4 + glint * 1.8) * inLight;
          if (v > 0) {
            data[o] = 253;
            data[o + 1] = 254;
            data[o + 2] = 255;
            data[o + 3] = Math.min(1, v * 1.8) * 200;
          } else {
            data[o] = 11;
            data[o + 1] = 11;
            data[o + 2] = 11;
            data[o + 3] = Math.min(1, -v * 1.8) * 85;
          }
        }
      }
    };
    const bend = () => {
      const mesh = meshRef.current;
      const map = mapRef.current;
      if (!mesh || !map || !bendImg || !bendCtx) return;
      const d = bendImg.data;
      for (let i = 0; i < GW * GH; i++) {
        const o = i * 4;
        d[o] = Math.max(0, Math.min(255, 128 + sx[i] * 160));
        d[o + 1] = Math.max(0, Math.min(255, 128 + sy[i] * 160));
        d[o + 2] = 128;
        d[o + 3] = 255;
      }
      bendCtx.putImageData(bendImg, 0, 0);
      map.setAttribute("href", bendCanvas.toDataURL());
      if (!bending) {
        mesh.style.filter = `url(#${filterId})`;
        bending = true;
      }
    };
    const unbend = () => {
      if (!bending) return;
      const mesh = meshRef.current;
      if (mesh) mesh.style.filter = "";
      bending = false;
    };
    const calm = () => {
      unbend();
      rings = [];
      if (drawn) ctx?.clearRect(0, 0, GW, GH);
      drawn = false;
    };

    const onDown = (e: PointerEvent) => {
      if (!canRipple()) return;
      const g = toGrid(e);
      const t = performance.now();
      lastClick = t;
      lastDrop = g;
      addRing({ x: g.x, y: g.y, t0: t, amp: 2.2, width: 3.2, speed: 58, life: 1.1 });
    };
    const onMove = (e: PointerEvent) => {
      const r = card.getBoundingClientRect();
      target = { x: clamp(((e.clientX - r.left) / r.width) * 2 - 1), y: clamp(((e.clientY - r.top) / r.height) * 2 - 1) };
      hover = true;
      if (!canRipple()) return;
      // A finger trailing through water: a small faint ring every few cells of travel, none just after a click.
      const g = toGrid(e);
      const t = performance.now();
      if (t - lastClick < 400) return;
      if (g.x > 0 && g.x < GW && g.y > 0 && g.y < GH && Math.hypot(g.x - lastDrop.x, g.y - lastDrop.y) > 9) {
        addRing({ x: g.x, y: g.y, t0: t, amp: 0.55, width: 2.2, speed: 40, life: 0.6 });
        lastDrop = g;
      }
    };
    const onLeave = () => {
      hover = false;
    };

    const frame = (t: number) => {
      const flowing = driftRef.current && !reduce.matches;
      if (flowing) phase += Math.min(t - last, 64) / 1000;
      last = t;
      if (!hover) {
        if (flowing) {
          // A slow figure-of-eight, so the light never stops in one place.
          const s = (t - start) / 1000;
          target = { x: Math.sin(s * 0.45) * 0.6, y: Math.sin(s * 0.31 + 1.2) * 0.45 };
        } else {
          target = { x: 0, y: 0 };
        }
      }
      // Ease toward the target, so the card follows the cursor with a little weight.
      now = { x: now.x + (target.x - now.x) * 0.08, y: now.y + (target.y - now.y) * 0.08 };
      const lean = tiltRef.current;
      const s = card.style;
      s.setProperty("--mc-rx", `${(-now.y * lean).toFixed(2)}deg`);
      s.setProperty("--mc-ry", `${(now.x * lean).toFixed(2)}deg`);
      s.setProperty("--mc-px", `${(50 + now.x * 50).toFixed(2)}%`);
      s.setProperty("--mc-py", `${(50 + now.y * 50).toFixed(2)}%`);
      s.setProperty("--mc-nx", now.x.toFixed(3));
      s.setProperty("--mc-ny", now.y.toFixed(3));
      s.setProperty("--mc-fa", Math.sin(phase * 0.55).toFixed(3));
      s.setProperty("--mc-fb", Math.cos(phase * 0.38 + 0.6).toFixed(3));

      if (rings.length) {
        // A ring is done once it has faded out.
        rings = rings.filter((ring) => (t - ring.t0) / 1000 < ring.life * 5);
        if (!canRipple() || !rings.length) calm();
        else {
          slopes(t);
          shade((0.5 + now.x * 0.5) * GW, (0.5 + now.y * 0.5) * GH);
          if (img && ctx) ctx.putImageData(img, 0, 0);
          drawn = true;
          if (meshRef.current) bend();
          else unbend();
        }
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };

    // Stop the loop while the card is off screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(wrap);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onDown);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const style = {
    "--mc-base": look.base,
    "--mc-ink": look.ink,
    "--mc-ink-dim": look.inkDim,
    "--mc-emboss": look.emboss,
    "--mc-grain": look.grain,
    "--mc-sheen": look.sheen,
    "--mc-spec": look.spec,
    "--mc-spec-shape": look.specShape,
    "--mc-falloff": look.falloff,
    "--mc-ripple": look.ripple,
    "--mc-tint": p.tint,
    "--mc-wave": p.wave,
  } as CSSProperties;

  return (
    <>
      <style>{CSS}</style>
      {/* The bend: pushes each point of the mesh by the ring's slope there (its red and green), up to 6% of the card. */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
        <filter id={filterId} x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          <feImage ref={mapRef} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="0.06" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="mc-wrap" ref={wrapRef}>
        <div className="mc-card" ref={cardRef} style={style}>
          <div className="mc-face" aria-hidden="true">
            {p.finish === "mesh" ? (
              <div className="mc-mesh" ref={meshRef}>
                <div className="mc-blob mc-deep" />
                <div className="mc-blob mc-light" />
                <div className="mc-blob mc-wave" />
                <div className="mc-blob mc-glow" />
              </div>
            ) : null}
            <div className="mc-layer mc-grain" />
            <div className="mc-layer mc-shade" />
            <div className="mc-layer mc-sheen" />
            <canvas className="mc-layer mc-ripple" ref={rippleRef} />
            <div className="mc-layer mc-spec" />
            <div className="mc-layer mc-edge" />
          </div>
          <div className="mc-content">
            <p className="mc-hello">Hello, I am Dvija,</p>
            <p className="mc-sub">Intentionally crafting experiences that are memorable to humans.</p>
            <p className="mc-role">{p.role}</p>
          </div>
        </div>
      </div>
    </>
  );
}
