import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BOOK_POSE, BOOK_REST_SCALE, BOOK_SIZE, CUP_POSE, LID_R, cupPoseFor, deskToWorld, restPoseFor } from "../bookPose.ts";
import { deskLayout, useDeskLayout } from "../deskLayout.ts";
import { DP_PER_UNIT } from "../deskSpace.ts";
import { SHADOW_THROW } from "../opening/openingPlan.ts";
import { opening } from "../opening/openingStore.ts";
import { bookDim, deskDark } from "./hit";
import { heroFollow } from "./liftState";

/** What the shadow lies under, at rest on the desk: its size in scene units (the footprint and the room the blur takes), its turn, and its shape. */
const FOOT = {
  book: { w: BOOK_SIZE.w * BOOK_REST_SCALE, h: BOOK_SIZE.h * BOOK_REST_SCALE, margin: 0.2, rot: BOOK_POSE.rotDeg, at: BOOK_POSE, round: 0.05 },
  cup: { w: 2 * LID_R * CUP_POSE.scale, h: 2 * LID_R * CUP_POSE.scale, margin: 0.2, rot: 0, at: CUP_POSE, round: LID_R * CUP_POSE.scale },
} as const;

/** A soft rounded-rectangle shadow as an alpha mask: dark inside the footprint, fading smoothly to nothing past its edge. */
function makeTexture(which: keyof typeof FOOT) {
  const f = FOOT[which];
  const W = 128;
  const pw = f.w + 2 * f.margin;
  const ph = f.h + 2 * f.margin;
  const c = document.createElement("canvas");
  c.width = c.height = W;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, W);
  const blur = 0.09;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const px = ((x + 0.5) / W - 0.5) * pw;
      const py = ((y + 0.5) / W - 0.5) * ph;
      const r = Math.min(f.round, f.w / 2, f.h / 2);
      const qx = Math.abs(px) - (f.w / 2 - r);
      const qy = Math.abs(py) - (f.h / 2 - r);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const t = THREE.MathUtils.clamp(0.5 - d / (2 * blur), 0, 1);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 0x0b;
      img.data[i + 3] = Math.round(255 * t * t * (3 - 2 * t));
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * The soft contact shadow under a part while it is set down in the opening (openingPlan.ts): wide, pale and thrown a little to the side
 * while the part is held up, tightening and coming in under it as it lands, then settling to the faint rest shadow the plan gives it
 * (REST_SHADOW: the book keeps one; the cup has its own floor shadow in its model, so its rest value is 0 and nothing doubles up).
 * The rest shadow is part of the rest state (an ordinary load starts with it, and the end of the opening is exactly that), and it belongs
 * to the book lying on the desk: it fades out as the book leaves its rest place (waiting, open, in a case) and in the chat's scrim.
 * A blurred plane laid on the desk under the part. It never takes the pointer.
 */
export default function LandShadow({ which }: { which: keyof typeof FOOT }) {
  const f = FOOT[which];
  const group = useRef<THREE.Group>(null);
  const tex = useMemo(() => makeTexture(which), [which]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }), [tex]);
  useEffect(
    () => () => {
      tex.dispose();
      mat.dispose();
    },
    [tex, mat],
  );
  // Where the part rests in this layout (desk mockup or tablet portrait column) and its turn there.
  useDeskLayout();
  // Read every frame: on a narrow window the tablet place moves and grows with the width (tabletPlaces.ts).
  const restNow = () => {
    const l = deskLayout();
    const r = which === "book" ? restPoseFor(l) : { ...cupPoseFor(l), rotDeg: 0 };
    const k = which === "book" ? (r as { scale: number }).scale / BOOK_REST_SCALE : cupPoseFor(l).scale / CUP_POSE.scale;
    return { p: deskToWorld(r.x, r.y), rot: which === "book" ? r.rotDeg : f.rot, k };
  };
  /** The book's own group (DeskBook mounts it just before this), found once, to see whether the book is still lying where it rests. */
  const body = useRef<THREE.Object3D | null>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { p, rot, k: kRest } = restNow();
    const s = opening.state[which];
    let keep = 1;
    if (which === "book") {
      if (!body.current && g.parent) {
        const i = g.parent.children.indexOf(g);
        const prev = i > 0 ? g.parent.children[i - 1] : null;
        if (prev && (prev as THREE.Group).isGroup) body.current = prev;
      }
      const b = body.current;
      if (b) {
        const away = Math.hypot(b.position.x - p.x, b.position.z - p.z) / 0.04 + Math.abs(b.scale.x / s.scale / (BOOK_REST_SCALE * kRest) - 1) / 0.05;
        keep = 1 - THREE.MathUtils.smoothstep(away, 0.5, 3);
      }
      keep *= (1 - heroFollow.mix) * (1 - bookDim.v);
    }
    if (which === "cup") keep *= 1 - deskDark.v;
    mat.opacity = s.shadowAlpha * keep;
    g.visible = mat.opacity > 0.002;
    if (!g.visible) return;
    g.position.set(p.x + (SHADOW_THROW.dx / DP_PER_UNIT) * s.shadowThrow, 0.0006, p.z + (SHADOW_THROW.dy / DP_PER_UNIT) * s.shadowThrow);
    g.rotation.y = -THREE.MathUtils.degToRad(rot);
    g.scale.setScalar(s.shadowSpread * kRest);
  });
  return (
    <group ref={group} visible={false}>
      <mesh material={mat} rotation-x={-Math.PI / 2} renderOrder={-1} raycast={() => null}>
        <planeGeometry args={[f.w + 2 * f.margin, f.h + 2 * f.margin]} />
      </mesh>
    </group>
  );
}
