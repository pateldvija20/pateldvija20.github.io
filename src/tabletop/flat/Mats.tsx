import { useEffect, useRef, useState, type Ref } from "react";
import { deskFrameAs } from "../deskSpace.ts";
import { blendMix } from "../layoutMove.ts";
import { toPx, type Frame } from "../deskSpace.ts";
import { CUTTING_BOX, LILAC_BOX } from "../figmaLayout.ts";
import LinenMat from "./LinenMat.tsx";
import { LEAN_PX } from "../lean.ts";
import type { DeskLayout } from "../deskLayout.ts";
import { useTheme } from "../DeskChrome.tsx";

type MatBox = { x: number; y: number; w: number; h: number; rot: number; radius: number };

/** A box of size w x h turned `rot` degrees (clockwise) about its top-left, placed so its bottom-right corner lands on (cx, cy). */
function byBottomRight(cx: number, cy: number, w: number, h: number, rot: number, radius: number): MatBox {
  const a = (rot * Math.PI) / 180;
  return { x: cx - (w * Math.cos(a) - h * Math.sin(a)), y: cy - (w * Math.sin(a) + h * Math.cos(a)), w, h, rot, radius };
}

/**
 * The mats on the tablet portrait desk (Dvija's sketches, 18 Dec), in the tablet space's desk px (deskLayout.ts TABLET_FRAME, 960 x 1280).
 * Light: the lilac mat fills the screen from just under the top edge, the cutting mat's corner over it at the top left, turned a little
 * counter-clockwise, its own corner hidden under the clock. Dark: the cutting mat fills the whole screen, straight, grown to cover it.
 */
const TABLET_MATS: Record<"light" | "dark", { lilac: MatBox; cut: MatBox }> = {
  light: {
    lilac: { x: -260, y: 96, w: 1480, h: 1700, rot: 0, radius: LILAC_BOX.radius },
    cut: byBottomRight(429, 182, CUTTING_BOX.w, CUTTING_BOX.h, -7, CUTTING_BOX.radius),
  },
  dark: {
    lilac: { x: -260, y: 96, w: 1480, h: 1700, rot: 0, radius: LILAC_BOX.radius },
    cut: { x: 480 - CUTTING_BOX.w * 0.9, y: 640 - CUTTING_BOX.h * 0.9, w: CUTTING_BOX.w * 1.8, h: CUTTING_BOX.h * 1.8, rot: 0, radius: CUTTING_BOX.radius },
  },
};

/** How far the mats' clip runs past the window on every side, so the desk's lean toward the pointer (up to LEAN_PX) never pulls a strip of bare desk in at an edge. */
const BLEED = LEAN_PX + 8;

/**
 * The two mats at the back of the desk, under everything: the lilac mat at the top left and Dvija's cutting mat at the right, placed as in the
 * Figma mockup (figmaLayout.ts). Each is an HTML box placed through the desk Frame, turned about its own top-left corner, so this layer sits
 * under the 2D SVG layer, the 3D canvas and the views. Each has one soft, faint contact shadow.
 */

const CUTTING_MAT_SRC = "/assets/desk/cutting-mat.svg"; // 1100 x 800 viewBox, the same proportions as the mockup's mat

/** The mats' one shadow: a short, wide, faint fall-off just under the edge (desk px; scaled with the desk). */
const MAT_SHADOW = (s: number) => `0 ${2 * s}px ${10 * s}px color-mix(in srgb, var(--black-80) 22%, transparent)`;

/**
 * The theme switch on tablets and phones (Dvija, 18 Dec: "the mat itself just moves aside"): the cutting mat slides and turns between
 * covering the screen (dark) and its corner at the top left (light), uncovering or covering the lilac mat and the bare desk. Eased only
 * for this long after a switch, so dragging the window still moves the mats with the drag.
 */
const THEME_SLIDE_MS = 720;
const THEME_SLIDE_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

/** `linenRef` and `cutRef` are the two mats' own layers: the opening slides each straight on its element (FlatDesk), the cutting mat a beat later. */
export default function Mats({
  frame,
  layout = "desk",
  linenRef,
  cutRef,
}: {
  frame: Frame;
  layout?: DeskLayout;
  linenRef?: Ref<HTMLDivElement>;
  cutRef?: Ref<HTMLDivElement>;
}) {
  const [theme] = useTheme();
  // True for a moment after the theme changes (not on the first paint), while the cutting mat slides. Decided while drawing, so the
  // transition is already on in the same paint that moves the mat.
  const lastTheme = useRef(theme);
  const slideUntil = useRef(0);
  if (lastTheme.current !== theme) {
    lastTheme.current = theme;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) slideUntil.current = performance.now() + THEME_SLIDE_MS + 60;
  }
  const sliding = performance.now() < slideUntil.current;
  // Draw once more when the slide is over, to take the transition off again.
  const [, settle] = useState(0);
  useEffect(() => {
    if (!sliding) return;
    const t = window.setTimeout(() => settle((n) => n + 1), slideUntil.current - performance.now() + 10);
    return () => window.clearTimeout(t);
  }, [sliding, theme]);
  const slide = sliding
    ? ["left", "top", "width", "height", "transform", "border-radius"].map((p) => `${p} ${THEME_SLIDE_MS}ms ${THEME_SLIDE_EASE}`).join(", ")
    : undefined;
  // On tablet the mats are stretched to cover whatever the window shows (a tall phone shows far more desk above and below the column).
  const boxes = (l: DeskLayout, f: Frame) => {
    if (l !== "tablet") return { lilac: LILAC_BOX as MatBox, cut: CUTTING_BOX as MatBox };
    const m = TABLET_MATS[theme === "light" ? "light" : "dark"];
    const pad = 40;
    const x0 = -f.ox / f.scale - pad;
    const y0 = -f.oy / f.scale - pad;
    const w = window.innerWidth / f.scale + 2 * pad;
    const h = window.innerHeight / f.scale + 2 * pad;
    // Light: the lilac mat from its top edge down past the window's bottom, edge to edge. Dark: the cutting mat grown to cover it all, centred.
    const lilac: MatBox = { ...m.lilac, x: Math.min(m.lilac.x, x0), w: Math.max(m.lilac.x + m.lilac.w, x0 + w) - Math.min(m.lilac.x, x0), h: Math.max(m.lilac.h, y0 + h - m.lilac.y) };
    if (theme === "light") return { lilac, cut: m.cut };
    const g = Math.max(w / CUTTING_BOX.w, h / CUTTING_BOX.h, 1.8);
    return { lilac, cut: { x: x0 + w / 2 - (CUTTING_BOX.w * g) / 2, y: y0 + h / 2 - (CUTTING_BOX.h * g) / 2, w: CUTTING_BOX.w * g, h: CUTTING_BOX.h * g, rot: 0, radius: CUTTING_BOX.radius } };
  };
  // Each mat in window px: as the desk draws it, as the tablet draws it, and part-way between while the window is between the two shapes
  // (layoutMove.ts blendMix), so dragging the window slides, turns and resizes them back and forth.
  type Screen = { left: number; top: number; w: number; h: number; rot: number; r: number };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const u = blendMix(vw, vh);
  const onScreen = (b: MatBox, f: Frame): Screen => {
    const p = toPx(f, b.x, b.y);
    return { left: p.x, top: p.y, w: b.w * f.scale, h: b.h * f.scale, rot: b.rot, r: b.radius * f.scale };
  };
  const mixed = (which: "lilac" | "cut"): Screen => {
    if (u <= 0 || u >= 1) return onScreen(boxes(layout, frame)[which], frame);
    const fD = deskFrameAs("desk", vw, vh);
    const fT = deskFrameAs("tablet", vw, vh);
    const a = onScreen(boxes("desk", fD)[which], fD);
    const b = onScreen(boxes("tablet", fT)[which], fT);
    const m = (x: number, y: number) => x + (y - x) * u;
    return { left: m(a.left, b.left), top: m(a.top, b.top), w: m(a.w, b.w), h: m(a.h, b.h), rot: m(a.rot, b.rot), r: m(a.r, b.r) };
  };
  const Lb = mixed("lilac");
  const Cb = mixed("cut");
  const s = frame.scale;
  return (
    <div aria-hidden style={{ position: "absolute", inset: -BLEED, overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: BLEED, top: BLEED, right: BLEED, bottom: BLEED }}>
      <div ref={linenRef} style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: Lb.left,
          top: Lb.top,
          width: Lb.w,
          height: Lb.h,
          transformOrigin: "0 0",
          transform: `rotate(${Lb.rot}deg)`,
          borderRadius: Lb.r,
          boxShadow: MAT_SHADOW(s),
        }}
      >
        <LinenMat w={Lb.w / s} h={Lb.h / s} s={s} radius={Lb.r / s} />
      </div>
      </div>
      <div ref={cutRef} style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: Cb.left,
          top: Cb.top,
          width: Cb.w,
          height: Cb.h,
          transformOrigin: "0 0",
          transform: `rotate(${Cb.rot}deg)`,
          borderRadius: Cb.r,
          background: "#1B1C1D",
          boxShadow: MAT_SHADOW(s),
          transition: slide,
        }}
      >
        <img
          src={CUTTING_MAT_SRC}
          alt=""
          draggable={false}
          style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", borderRadius: Cb.r, display: "block", transition: sliding ? `border-radius ${THEME_SLIDE_MS}ms ${THEME_SLIDE_EASE}` : undefined }}
        />
      </div>
      </div>
      </div>
    </div>
  );
}
