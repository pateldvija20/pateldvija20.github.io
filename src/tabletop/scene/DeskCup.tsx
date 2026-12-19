import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import Cup, { inkLayout } from "../objects/Cup";
import { COASTER, CUP_POSE, cupPoseFor, deskToWorld } from "../bookPose.ts";
import { deskLayout, useDeskLayout } from "../deskLayout.ts";
import { carried } from "../layoutMove.ts";
import { cupNudge } from "../cupStack.ts";
import type { DeskAction } from "../deskState.ts";
import { applyClip, clipOff, inClip, makeClip, spreadClip } from "./clip";
import { CHAT_ROLL_DEG, CHAT_TILT_DEG, CHAT_YAW_DEG, chatCup, cupRef, sleeveInk } from "./cupState";
import { deskDark, isBlocked, useHit } from "./hit";
import { opening } from "../opening/openingStore.ts";
import { precompileLanded, setFade } from "./fade";

/** The lid's (and cup's) white on the desk: off-white, so from above the lid's ring shades and it does not read as a flat sticker. */
const DESK_WHITE = "#ECE8E1";
const DESK_WHITE_GLOW = 0.04;

/**
 * Gives the cup its own off-white plastic and paper for the desk: clones of the cup's white ones (never the shared materials), one clone per original so meshes that shared a material still do. The white ones are the glowing, untextured
 * ones (the sleeve is textured, the sip hole is grey). Returns the clones, to dispose.
 */
function toneWhites(root: THREE.Object3D): THREE.Material[] {
  const made = new Map<THREE.Material, THREE.MeshPhysicalMaterial>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const m = mesh.material;
    if (!mesh.isMesh || Array.isArray(m)) return;
    const p = m as THREE.MeshPhysicalMaterial;
    if (!p.isMeshPhysicalMaterial || p.map || p.emissiveIntensity !== 0.14 || p.userData.deskTone) return;
    let c = made.get(p);
    if (!c) {
      c = p.clone();
      c.color.set(DESK_WHITE);
      c.emissiveIntensity = DESK_WHITE_GLOW;
      c.userData.deskTone = true;
      made.set(p, c);
    }
    mesh.material = c;
  });
  return [...made.values()];
}

/** The widest the written name may be, as a share of the sleeve's full turn. */
const NAME_MAX_FRAC = 0.26;

/** No clipping at all (a fixed set, so switching to it never pops): in the chat the cup is never under the book. */
const noClip = makeClip();
clipOff(noClip);

/**
 * The cup on the desk, lid on all the time, coffee in. On the desk it rests at a slight fixed tilt toward the viewer (no cursor lean: the whole scene leans instead, elsewhere).
 * In the contact chat `lift` (0..1, from `cupRef`, driven by the chat view) raises it toward the camera and stands it upright, seen
 * from the side, at the panel's left edge, where `chatCup` says.
 */
const identity = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const roll = new THREE.Quaternion();
const restAt = new THREE.Vector3(0, 0.0008, 0);

export default function DeskCup({ dispatch, lift, spin }: { dispatch: (a: DeskAction) => void; lift: number; spin: number }) {
  const hit = useHit();
  const root = useRef<THREE.Group>(null);
  const hov = useRef(false);
  // If this unmounts while hovered, give the hover back so the canvas cannot stay pointer-events: auto.
  useEffect(
    () => () => {
      if (hov.current) {
        hov.current = false;
        hit.leave();
      }
    },
    [hit, hov],
  );
  const k = useRef(0);
  const warm = useRef(0);
  const primed = useRef(false);
  const toned = useRef<THREE.Material[] | null>(null);
  useEffect(
    () => () => {
      toned.current?.forEach((m) => m.dispose());
      toned.current = null;
    },
    [],
  );
  const darkened = useRef(false);
  const fading = useRef(false);
  const shadow = useRef<THREE.Object3D | null>(null);
  const flat = useMemo(() => new THREE.Quaternion(), []);
  // Where it stands: the desk mockup's spot, or its place in the tablet portrait column (re-rendered when the window crosses over).
  const layout = useDeskLayout();
  void layout;

  // The visitor's name must fit the arc of the sleeve that faces the viewer in the chat (about 95 degrees of the 360), whatever its length.
  useLayoutEffect(() => {
    inkLayout.maxFrac = NAME_MAX_FRAC;
    return () => {
      inkLayout.maxFrac = 0;
    };
  }, []);

  useLayoutEffect(() => {
    // A name already written for a chat that opened before the cup finished loading must stay.
    if (!chatCup.panel) Object.assign(sleeveInk, { p: 0, name: "" });
  }, []);

  useFrame((state, dt) => {
    const g = root.current;
    if (!g) return;
    // The first frame the cup's meshes exist (it loads with the scene), before anything fades or clips them: its desk-only off-white.
    if (!toned.current) {
      const made = toneWhites(g);
      if (made.length) toned.current = made;
    }
    // While the chat panel is up the cup is only to look at: it gives its hover back, and the pointer goes through it to the panel.
    if (chatCup.panel && hov.current) {
      hov.current = false;
      hit.leave();
    }
    k.current += ((hov.current ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 12));
    // The open book lies over the cup on the desk: whatever is inside the spread's footprint is not drawn (spreadClip, set by the book). Never in the chat.
    applyClip(g, chatCup.panel ? noClip : spreadClip);
    const chat = deskToWorld(chatCup.x, chatCup.y);
    const up = THREE.MathUtils.clamp(lift + cupRef.lift, 0, 1);
    const to = THREE.MathUtils.smoothstep(up, 0, 1);
    // Where it rests now, or, crossing between the desk and tablet portrait, where it is on its lift-and-settle (layoutMove.ts).
    const mv = carried("cup", (l) => ({ ...cupPoseFor(l), rot: 0, k: cupPoseFor(l).scale / CUP_POSE.scale }));
    const p = deskToWorld(mv.x, mv.y);
    // Mid-drag between layouts it steps aside rather than ever lie over the book (cupStack.ts).
    const n = cupNudge();
    p.x += n.x;
    p.z += n.z;
    g.position.set(p.x + (chat.x - p.x) * to, 0.001 + COASTER.thick * (1 - to) + 0.35 * up + 0.03 * k.current, p.z + (chat.z - p.z) * to);
    // The opening sets the cup down (see DeskBook): a touch larger above the desk, landing at CUP_POSE; faded out until it arrives.
    const L = opening.state.cup;
    warm.current++;
    if (!L.landed || fading.current) {
      const a = warm.current < 4 ? 1 : L.alpha;
      // Once the scene is ready and before this part shows, compile its landed look too, so landing never stalls a frame.
      if (!primed.current && a === 0 && opening.sceneReady) {
        primed.current = true;
        precompileLanded(g, a, state.gl, state.scene, state.camera);
      } else setFade(g, a * (1 - deskDark.v));
      fading.current = !(L.landed && warm.current >= 4);
    } else if (deskDark.v > 0 || darkened.current) {
      // Behind a selected book the desk goes dark: the cup fades into it.
      setFade(g, 1 - deskDark.v, false);
      darkened.current = deskDark.v > 0;
    }
    // Gone into the dark: not drawn at all (an invisible cup must not hide any of the book).
    g.visible = deskDark.v < 0.995;
    g.scale.setScalar((CUP_POSE.scale * mv.scale + (chatCup.scale - CUP_POSE.scale * mv.scale) * to) * (1 + 0.02 * k.current) * L.scale);
    // Turn about the cup's own axis first, then tip it in the world: the resting tilt toward the viewer on the desk, standing up
    // (-90 degrees, its front toward the camera) in the chat.
    g.rotation.order = "ZXY";
    g.rotation.set(
      THREE.MathUtils.degToRad(CUP_POSE.tiltDeg + (CHAT_TILT_DEG - CUP_POSE.tiltDeg) * to),
      THREE.MathUtils.degToRad(CUP_POSE.lidAngleDeg + (CHAT_YAW_DEG - CUP_POSE.lidAngleDeg) * to),
      0,
    );
    // Then lean it in the screen's plane (about the camera's axis, the world up) as it stands up in the chat.
    if (to > 0) g.quaternion.premultiply(roll.setFromAxisAngle(UP, THREE.MathUtils.degToRad(CHAT_ROLL_DEG * to)));
    // The cup's floor shadow lies on the surface it stands on, not tipped with the cup: on the coaster it would dip under the board's top on one side and float over it on the other.
    // It is laid flat (the cup's tilt undone, a hair above the coaster) while the cup rests, and left as modelled as the cup rises into the chat.
    if (!shadow.current) g.traverse((o) => void (o.userData.floorShadow && (shadow.current = o)));
    const sh = shadow.current;
    if (sh) {
      flat.copy(g.quaternion).invert();
      sh.quaternion.copy(flat).slerp(identity, to);
      // On the coaster its fall-off (drawn for the bare desk) is a fifth as strong.
      (sh as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.opacity = 0.2 + 0.8 * to;
      sh.position.set(0, 0.001, 0).applyQuaternion(flat).divideScalar(g.scale.x).lerp(restAt, to);
    }
  });

  /** True where the cup must not take the pointer: in the chat, under an HTML view, where the open book lies over it (it is hidden there). */
  const ignored = (e: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>) =>
    chatCup.panel !== null || isBlocked(e) || inClip(spreadClip, e.point) || deskLayout() === "tablet"; // tablet: no clicks yet (Dvija, 18 Dec)

  return (
    <group
      ref={root}
      onPointerOver={(e) => {
        if (ignored(e)) return;
        e.stopPropagation();
        if (hov.current) return;
        hov.current = true;
        hit.enter();
      }}
      onPointerMove={(e) => {
        // Over the part of the cup an HTML view covers, or the book lies over, it does not count as hovered; moving off onto the cup does.
        if (ignored(e)) {
          if (hov.current) {
            hov.current = false;
            hit.leave();
          }
        } else if (!hov.current) {
          e.stopPropagation();
          hov.current = true;
          hit.enter();
        }
      }}
      onPointerOut={() => {
        if (!hov.current) return;
        hov.current = false;
        hit.leave();
      }}
      onClick={(e) => {
        if (ignored(e)) return;
        e.stopPropagation();
        dispatch({ type: "openChat" });
      }}
    >
      <Cup />
    </group>
  );
}
