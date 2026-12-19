import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { COASTER, CUP_POSE, LID_R, cupPoseFor, deskToWorld } from "../bookPose.ts";
import { useDeskLayout } from "../deskLayout.ts";
import { carried } from "../layoutMove.ts";
import { cupNudge } from "../cupStack.ts";
import { kraftCanvas } from "../objects/kraft";
import { applyClip, panelClip, spreadClip } from "./clip";
import { chatCup, cupRef } from "./cupState";
import { bookDim, deskDark, SCRIM } from "./hit";
import { setFade } from "./fade";

const R = COASTER.diameter / 2;
/** Texels across the top face: 1024 over 0.415 units is about 2470 per unit, crisp at 2x DPR (zoom is about 0.7 x 575 px per unit). */
const TEX = 1024;
/** Fibre and fleck size, so they match the book cover's physical size (1365 texels per unit there). */
const TEX_SCALE = TEX / COASTER.diameter / 1365;
/** The board's top face is tinted up so it reads about #B7875C under the desk light; the cut edge is a darker kraft. */
const TOP_TINT = "#FFFFFF";
const EDGE = "#8A6540";

/** The coaster's own soft shadow on the mat, seen from above: the cup's recipe (a soft fall-off thrown to the back right, a tight darker ring at the rim), sized to the coaster and thrown less, as it is only 3 mm tall. */
const SHADOW_SIZE = COASTER.diameter * 1.7;
function shadowMap() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const px = S / SHADOW_SIZE;
  const cx = S / 2;
  const cy = S / 2;
  const dir = new THREE.Vector2(0.55, -0.83).normalize();
  const len = 0.025;
  g.fillStyle = "#000";
  g.filter = `blur(${0.02 * px}px)`;
  for (let s = 0.2; s <= 1.001; s += 0.2) {
    g.globalAlpha = 0.04 * (1 - s * 0.6);
    g.beginPath();
    g.arc(cx + dir.x * len * s * px, cy + dir.y * len * s * px, THREE.MathUtils.lerp(R, R + 0.02, s) * px, 0, Math.PI * 2);
    g.fill();
  }
  g.filter = `blur(${0.005 * px}px)`;
  g.globalAlpha = 0.08;
  g.beginPath();
  g.arc(cx, cy, R * 1.0 * px, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(c);
}

/** The cup's soft shadow on the board (top face), clipped to the board: a wide fall-off thrown to the back right, and a faint tight ring where the lid's rim is. Plane space: the board's size, its centre in the middle. */
const CUP_LID_R = LID_R * CUP_POSE.scale;
function cupShadowMap() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const px = S / COASTER.diameter;
  // The board is centred in the map; the lid is centred on the cup's axis, which is off the board's centre by minus the shift.
  const cx = S / 2;
  const cy = S / 2;
  const lx = cx - COASTER.shiftX * px;
  const ly = cy - COASTER.shiftZ * px;
  const dir = new THREE.Vector2(0.55, -0.83).normalize();
  g.beginPath();
  g.arc(cx, cy, (R - 0.002) * px, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "#000";
  g.filter = `blur(${0.02 * px}px)`;
  g.globalAlpha = 0.08;
  g.beginPath();
  g.arc(lx + dir.x * 0.022 * px, ly + dir.y * 0.022 * px, (CUP_LID_R + 0.003) * px, 0, Math.PI * 2);
  g.fill();
  g.filter = `blur(${0.006 * px}px)`;
  g.globalAlpha = 0.05;
  g.beginPath();
  g.arc(lx + dir.x * 0.006 * px, ly + dir.y * 0.006 * px, CUP_LID_R * px, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(c);
}

/**
 * The kraft coaster on the desk under the cup: a real thin cylinder (so its edge shows when the desk tilts), the shelf's kraft cardboard on its
 * top face, matte. It is drawn in the transparent pass, after the cup's floor shadow, and writes no depth: the cup's tilted floor shadow (which dips under the coaster's top on the near side, and is heavy) neither gets cut off by it nor darkens it. The coaster has its own soft shadow instead. It stays where the cup rests; the cup moves off it (the chat) and does not take it along. Never takes the pointer
 * (a click on it reaches what is below, and the cup's own hit area is untouched). Drawn over the chat's scrim the way the book is: dimmed
 * with it, and cut away where the chat panel is; under the open book or a case page it is clipped like the cup.
 */
export default function Coaster() {
  const group = useRef<THREE.Group>(null);
  const k = useMemo(() => {
    const canvas = kraftCanvas(TEX, TEX, TEX_SCALE, 23);
    // A thin, slightly darker rim round the top face, where the board's edge turns down.
    const rg = canvas.getContext("2d")!;
    rg.strokeStyle = "rgba(96,62,34,0.3)";
    rg.lineWidth = TEX * 0.012;
    rg.beginPath();
    rg.arc(TEX / 2, TEX / 2, TEX / 2 - rg.lineWidth / 2, 0, Math.PI * 2);
    rg.stroke();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const geo = new THREE.CylinderGeometry(R, R, COASTER.thick, 128, 1);
    // Solid and depth-writing: the cup (opaque at rest) and the desk's tilt then order against it by depth, whichever way it leans.
    const top = new THREE.MeshStandardMaterial({ map, color: TOP_TINT, roughness: 0.95, metalness: 0, envMapIntensity: 0.6 });
    const edge = new THREE.MeshStandardMaterial({ color: EDGE, roughness: 0.98, metalness: 0, envMapIntensity: 0.6 });
    // Lies a hair above the top face, depth-tested so the cup hides it where it stands, and never writes depth.
    const cupShadowMat = new THREE.MeshBasicMaterial({ map: cupShadowMap(), color: "#2A2622", transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const cupShadowGeo = new THREE.PlaneGeometry(COASTER.diameter, COASTER.diameter);
    cupShadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowMap(), color: "#2A2622", transparent: true, depthWrite: false, toneMapped: false });
    const shadowGeo = new THREE.PlaneGeometry(SHADOW_SIZE, SHADOW_SIZE);
    shadowGeo.rotateX(-Math.PI / 2);
    return { map, geo, top, edge, shadowMat, shadowGeo, cupShadowMat, cupShadowGeo, topColor: new THREE.Color(TOP_TINT), edgeColor: new THREE.Color(EDGE) };
  }, []);
  useEffect(
    () => () => {
      k.map.dispose();
      k.shadowMat.map?.dispose();
      k.geo.dispose();
      k.top.dispose();
      k.edge.dispose();
      k.shadowMat.dispose();
      k.shadowGeo.dispose();
      k.cupShadowMat.map?.dispose();
      k.cupShadowMat.dispose();
      k.cupShadowGeo.dispose();
    },
    [k],
  );
  const at = cupPoseFor(useDeskLayout());
  const p = deskToWorld(at.x, at.y);

  const darkened = useRef(false);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    // It stays under the cup as the window is dragged between the desk and tablet shapes (layoutMove.ts).
    const mv = carried("cup", (l) => ({ ...cupPoseFor(l), rot: 0, k: cupPoseFor(l).scale / CUP_POSE.scale }));
    const q = deskToWorld(mv.x, mv.y);
    // Mid-drag between layouts it steps aside with the cup rather than ever lie under the book (cupStack.ts).
    const n = cupNudge();
    g.position.set(q.x + n.x + COASTER.shiftX * mv.scale, 0, q.z + n.z + COASTER.shiftZ * mv.scale);
    g.scale.setScalar(mv.scale);
    applyClip(g, chatCup.panel ? panelClip : spreadClip);
    // The chat's scrim lies under the canvas, so what is drawn over it is darkened to the scrim's own darkness, as the book is.
    const dim = 1 - SCRIM.alpha * bookDim.v;
    k.top.color.copy(k.topColor).multiplyScalar(dim);
    k.edge.color.copy(k.edgeColor).multiplyScalar(dim);
    k.shadowMat.opacity = dim;
    k.cupShadowMat.opacity = dim * (1 - THREE.MathUtils.clamp(cupRef.lift, 0, 1));
    // Behind a selected book the desk goes dark: the coaster fades into it with the cup.
    if (deskDark.v > 0 || darkened.current) {
      setFade(g, 1 - deskDark.v, false);
      darkened.current = deskDark.v > 0;
    }
    // Gone into the dark: not drawn at all (an invisible cup must not hide any of the book).
    g.visible = deskDark.v < 0.995;
  });

  return (
    <group ref={group} position={[p.x + COASTER.shiftX, 0, p.z + COASTER.shiftZ]}>
      <mesh geometry={k.shadowGeo} material={k.shadowMat} position={[0, 0.0006, 0]} renderOrder={-2} raycast={() => null} />
      {/* Drawn before everything else opaque (renderOrder -20): a fading cup's depth-only twin (fade.ts, renderOrder -10) would otherwise write depth first and cut the cup's whole silhouette out of the coaster, leaving it hollow. */}
      {/* Cylinder groups: 0 side, 1 top, 2 bottom. */}
      <mesh geometry={k.geo} material={[k.edge, k.top, k.edge]} position={[0, COASTER.thick / 2, 0]} renderOrder={-20} raycast={() => null} />
      <mesh geometry={k.cupShadowGeo} material={k.cupShadowMat} position={[0, COASTER.thick + 0.0004, 0]} renderOrder={-1} raycast={() => null} />
    </group>
  );
}
