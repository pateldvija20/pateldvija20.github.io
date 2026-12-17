import type { Ref } from "react";
import { toPx, type Frame } from "../deskSpace.ts";
import { CUTTING_BOX, LILAC_BOX } from "../figmaLayout.ts";
import LinenMat from "./LinenMat.tsx";
import { LEAN_PX } from "../lean.ts";

/** How far the mats' clip runs past the window on every side, so the desk's lean toward the pointer (up to LEAN_PX) never pulls a strip of bare desk in at an edge. */
const BLEED = LEAN_PX + 8;

/**
 * The two mats at the back of the desk, under everything: the lilac mat at the top left and Dvija's cutting mat at the right, placed as in the
 * Figma mockup (figmaLayout.ts). Each is an HTML box placed through the desk Frame, turned about its own top-left corner, so this layer sits
 * under the 2D SVG layer, the 3D canvas and the views. Each has one soft, faint contact shadow.
 */

const CUTTING_MAT_SRC = "/assets/desk/cutting-mat.svg"; // 1100 x 800 viewBox, the same proportions as the mockup's mat

/** The mats' one shadow: a short, wide, faint fall-off just under the edge (desk px; scaled with the desk). */
const MAT_SHADOW = (s: number) => `0 ${2 * s}px ${10 * s}px rgba(2, 4, 7, 0.22)`;

/** `linenRef` and `cutRef` are the two mats' own layers: the opening slides each straight on its element (FlatDesk), the cutting mat a beat later. */
export default function Mats({ frame, linenRef, cutRef }: { frame: Frame; linenRef?: Ref<HTMLDivElement>; cutRef?: Ref<HTMLDivElement> }) {
  const plain = toPx(frame, LILAC_BOX.x, LILAC_BOX.y);
  const cut = toPx(frame, CUTTING_BOX.x, CUTTING_BOX.y);
  const s = frame.scale;
  return (
    <div aria-hidden style={{ position: "absolute", inset: -BLEED, overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: BLEED, top: BLEED, right: BLEED, bottom: BLEED }}>
      <div ref={linenRef} style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: plain.x,
          top: plain.y,
          width: LILAC_BOX.w * s,
          height: LILAC_BOX.h * s,
          transformOrigin: "0 0",
          transform: `rotate(${LILAC_BOX.rot}deg)`,
          borderRadius: LILAC_BOX.radius * s,
          boxShadow: MAT_SHADOW(s),
        }}
      >
        <LinenMat w={LILAC_BOX.w} h={LILAC_BOX.h} s={s} radius={LILAC_BOX.radius} />
      </div>
      </div>
      <div ref={cutRef} style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          left: cut.x,
          top: cut.y,
          width: CUTTING_BOX.w * s,
          height: CUTTING_BOX.h * s,
          transformOrigin: "0 0",
          transform: `rotate(${CUTTING_BOX.rot}deg)`,
          borderRadius: CUTTING_BOX.radius * s,
          background: "#1B1B1B",
          boxShadow: MAT_SHADOW(s),
        }}
      >
        <img
          src={CUTTING_MAT_SRC}
          alt=""
          draggable={false}
          style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", borderRadius: CUTTING_BOX.radius * s, display: "block" }}
        />
      </div>
      </div>
      </div>
    </div>
  );
}
