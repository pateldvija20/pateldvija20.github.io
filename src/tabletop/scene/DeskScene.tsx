import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SWING_MS, backClose } from "./backClose.ts";
import gsap from "gsap";
import { Canvas, events as createEvents, useThree } from "@react-three/fiber";
import * as THREE from "three";
import FrameGuard from "../three/frameGuard";
import "../three/pageTheme";
import { DP_PER_UNIT, viewCentre, type Frame } from "../deskSpace.ts";
import { deskToWorld } from "../bookPose.ts";
import type { DeskAction, DeskView } from "../deskState.ts";
import DeskBook from "./DeskBook";
import { HitProvider, isBlocked } from "./hit";
import Coaster from "./Coaster";
import DeskCup from "./DeskCup";
import DeskLight from "./DeskLight";
import LandShadow from "./LandShadow";
import { markSceneReady } from "../opening/openingStore.ts";

/**
 * The transparent top-down canvas over the flat desk. Orthographic, looking straight down (+Y, up = -Z):
 * desk px (x, y) is world (x / DP_PER_UNIT, 0, y / DP_PER_UNIT) and the zoom is frame.scale * DP_PER_UNIT.
 *
 * Pointer events: the canvas element itself has `pointer-events: none`, so the SVG beneath gets every click.
 * R3F listens on document.body instead, raycasts each pointer move, and while the pointer is over the book,
 * or the cup the canvas switches to `pointer-events: auto` so that click goes to the 3D object and
 * not on to the SVG behind it. In the contact chat the canvas is raised above the chat panel (z-index) so the cup floats in
 * front of it; the book is then clipped away where the panel is, and the cup takes no pointer, so the panel stays clickable. HTML views that sit above the desk should carry `data-blocks-scene` so the
 * canvas ignores pointers over them.
 */

/**
 * Looks straight down at the desk point at the middle of the window (viewCentre: the desk's middle everywhere except on a phone,
 * where the frame is shifted onto the book and cup); zoom follows the window fit.
 */
function CameraRig({ frame }: { frame: Frame }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const { width, height } = useThree((s) => s.size);
  useLayoutEffect(() => {
    const m = viewCentre(frame, width, height);
    const c = deskToWorld(m.x, m.y);
    camera.up.set(0, 0, -1);
    camera.position.set(c.x, 10, c.z);
    camera.near = 0.1;
    camera.far = 40;
    camera.zoom = frame.scale * DP_PER_UNIT;
    camera.lookAt(c.x, 0, c.z);
    camera.updateProjectionMatrix();
  }, [camera, frame.scale, frame.ox, frame.oy, width, height]);
  return null;
}

/** The book is open for any view that shows its pages or comes out of them; closed on the bare desk, waiting (`focus`), the Resume and the chat. */
export function bookOpenFor(view: DeskView): number {
  return view.kind === "book" || view.kind === "case" || view.kind === "canvas" ? 1 : 0;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The cover hinge, 0..1: tweened (1 s, a clear ease in and out: Dvija, 11 Dec, slower and noticeable without dragging) as the view changes, instantly under reduced motion. A ref, so the frame loop reads it without re-rendering. */
function useOpenRef(view: DeskView) {
  const target = bookOpenFor(view);
  const ref = useRef({ current: target });
  useEffect(() => {
    const o = ref.current;
    if (reducedMotion()) {
      gsap.killTweensOf(o);
      o.current = target;
      return;
    }
    // power2, not power3: the cover is seen through the middle of its swing instead of snapping past it (Dvija, 19 Dec). Closing from the
    // back the hinge is the swing, and slower (backClose.ts).
    const back = backClose.on && target === 0;
    const tween = gsap.to(o, { current: target, duration: back ? SWING_MS / 1000 : 1, delay: back ? backClose.lead / 1000 : 0, ease: "power2.inOut", overwrite: true });
    return () => {
      tween.kill();
    };
  }, [target]);
  return ref.current;
}

/**
 * R3F's default events, except that a click, press or release that landed on an HTML view covering the scene
 * (`data-blocks-scene`) never reaches the 3D objects beneath it. Moves still pass, so hover can end; the objects
 * also check `isBlocked` before they begin to count as hovered.
 */
const BLOCKED = new Set(["onClick", "onDoubleClick", "onContextMenu", "onPointerDown", "onPointerUp", "onWheel"]);
function sceneEvents(store: Parameters<typeof createEvents>[0]) {
  const base = createEvents(store);
  const handlers = Object.fromEntries(
    Object.entries(base.handlers!).map(([k, fn]) => [
      k,
      BLOCKED.has(k) ? (e: Event) => (isBlocked({ nativeEvent: e }) ? undefined : (fn as (e: Event) => void)(e)) : fn,
    ]),
  ) as unknown as typeof base.handlers;
  // Hidden objects take no pointer: R3F raycasts invisible meshes, so drop any hit whose object, or any ancestor, is not visible.
  const filter = (hits: THREE.Intersection[]) =>
    hits.filter((h) => {
      for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (o.visible === false) return false;
      return true;
    });
  return { ...base, handlers, filter };
}

/** Calls `onReady` a couple of frames after everything inside the surrounding Suspense has loaded and drawn. */
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    let a = requestAnimationFrame(() => {
      a = requestAnimationFrame(onReady);
    });
    return () => cancelAnimationFrame(a);
  }, [onReady]);
  return null;
}

type Props = {
  frame: Frame;
  view: DeskView;
  dispatch: (a: DeskAction) => void;
};

export default function DeskScene({ frame, view, dispatch }: Props) {
  const open = useOpenRef(view);
  // The 3D layer shows once the book and cup are ready (never see-through while they load); the wrapper's fade covers the reveal.
  const [ready, setReady] = useState(false);
  return (
    <Canvas
      className="desk-canvas"
      style={{ position: "absolute", inset: 0, pointerEvents: "none",
        zIndex: view.kind === "chat" || view.kind === "case" ? 30 : undefined,
        opacity: ready ? 1 : 0,
        // No fade of its own: the desk's wrapper fades the whole desk in together (TabletopApp, [data-opening-wait]).
        transition: "none",
      }}
      orthographic
      dpr={[1, 2]}
      events={sceneEvents}
      eventSource={document.body}
      eventPrefix="client"
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      onCreated={(s) => {
        s.gl.setClearColor(0x000000, 0);
        // The cup is hidden under the open book, and the book under the chat panel, by clipping planes on their materials.
        s.gl.localClippingEnabled = true;
        if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__desk = s;
      }}
    >
      <FrameGuard />
      <CameraRig frame={frame} />
      <DeskLight />
      <HitProvider kind={view.kind}>
        <Suspense fallback={null}>
          <DeskBook view={view} dispatch={dispatch} open={open} frame={frame} />
          <LandShadow which="book" />
          <LandShadow which="cup" />
          <Coaster />
          <DeskCup dispatch={dispatch} lift={0} spin={0} />
          <Ready
            onReady={() => {
              setReady(true);
              markSceneReady();
            }}
          />
        </Suspense>
      </HitProvider>
    </Canvas>
  );
}
