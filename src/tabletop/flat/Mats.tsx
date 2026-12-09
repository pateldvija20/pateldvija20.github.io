import type { Ref } from "react";
import { toPx, type Frame } from "../deskSpace.ts";
import { sk } from "./resumeSheet.ts";
import LinenMat from "./LinenMat.tsx";
import { LEAN_PX } from "../lean.ts";

/** How far the mats' clip runs past the window on every side, so the desk's lean toward the pointer (up to LEAN_PX) never pulls a strip of bare desk in at an edge. */
const BLEED = LEAN_PX + 8;

/**
 * The two mats at the back of the desk, under everything: the dusty-blue linen mat on the left and Dvija's cutting mat on
 * the right, overlapping and turned, as in sketch 01 (docs/desk-portfolio/refs/01-scene1-sketch.webp). Each is an HTML box
 * placed through the desk Frame, so this layer sits under the 2D SVG layer, the 3D canvas and the views.
 */

const CUTTING_MAT_SRC = "/assets/desk/cutting-mat.svg"; // 1100 x 800 viewBox
const CUTTING_ASPECT = 1100 / 800;

// Cutting mat: top-left corner where the sketch's right-hand mat meets its top edge; turned the way that edge runs.
const CUT = (() => {
  const [x, y] = sk(1398, 397);
  const w = 1380; // runs off the right and the bottom of the desk, as in the sketch
  return { x, y, w, h: w / CUTTING_ASPECT, rot: 7.3, boardW: 3600, boardH: 3600 };
})();

// Linen mat: top-right corner hidden under the book; its top edge and right edge are the two lines the sketch shows at the lower left.
const PLAIN = (() => {
  const [x, y] = sk(1420, 860);
  return { x, y, w: 2600, h: 3000, rot: 8 };
})();

/** `linenRef` and `cutRef` are the two mats' own layers: the opening slides each straight on its element (FlatDesk), the cutting mat a beat later. */
export default function Mats({ frame, linenRef, cutRef }: { frame: Frame; linenRef?: Ref<HTMLDivElement>; cutRef?: Ref<HTMLDivElement> }) {
  const plain = toPx(frame, PLAIN.x, PLAIN.y);
  const cut = toPx(frame, CUT.x, CUT.y);
  const s = frame.scale;
  return (
    <div aria-hidden style={{ position: "absolute", inset: -BLEED, overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: BLEED, top: BLEED, right: BLEED, bottom: BLEED }}>
      <div ref={linenRef} style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: plain.x - PLAIN.w * s,
          top: plain.y,
          width: PLAIN.w * s,
          height: PLAIN.h * s,
          transformOrigin: "100% 0",
          transform: `rotate(${PLAIN.rot}deg)`,
          borderRadius: 18 * s,
          boxShadow: `0 ${6 * s}px ${24 * s}px rgba(10, 10, 10, 0.45)`,
        }}
      >
        <LinenMat w={PLAIN.w} h={PLAIN.h} s={s} />
      </div>
      </div>
      {/* The printed mat sits at the top-left of a much longer plain #1B1B1B board (the SVG's own base), so the right and bottom edges never show at any window size. */}
      <div ref={cutRef} style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: cut.x,
          top: cut.y,
          width: CUT.boardW * s,
          height: CUT.boardH * s,
          transformOrigin: "0 0",
          transform: `rotate(${CUT.rot}deg)`,
          borderRadius: 14 * s,
          background: "#1B1B1B",
          boxShadow: `0 ${6 * s}px ${24 * s}px rgba(10, 10, 10, 0.5)`,
        }}
      >
        <img
          src={CUTTING_MAT_SRC}
          alt=""
          draggable={false}
          style={{ position: "absolute", left: 0, top: 0, width: CUT.w * s, height: CUT.h * s, borderRadius: 14 * s, display: "block" }}
        />
      </div>
      </div>
      </div>
    </div>
  );
}
