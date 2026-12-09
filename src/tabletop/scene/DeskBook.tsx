import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import WorkBook, { WORK_SIZE } from "../objects/WorkBook";
import { BOOK_BOARD, BOOK_POSE, BOOK_SIZE, OPEN_SLIDE, READ_SCALE, deskToWorld, heroPose, mixPose, poseForView, REST_POSE, readPlace, type BookPoseState } from "../bookPose.ts";
import { readCentre, toDesk, type Frame } from "../deskSpace.ts";
import { type DeskAction, type DeskView } from "../deskState.ts";
import { bookTilt } from "../lean.ts";
import { motionAllowed, pointer } from "../pointerState.ts";
import OpenBook from "./OpenBook";
import { applyClip, clipKeep, clipOff, clipRect, makeClip, spreadClip } from "./clip";
import { caseHero } from "../caseHero.ts";
import { ART_HOLD_MS, flipState, turnPages } from "../flip.ts";
import { chatCup } from "./cupState";
import { SCRIM, bookDim, isBlocked, useHit } from "./hit";
import { heroFollow, heroRect, keepRect } from "./liftState.ts";
import { opening } from "../opening/openingStore.ts";
import { precompileLanded, setFade } from "./fade";

export { BOOK_POSE };

const HOVER_LIFT = 0.02;

/**
 * The Work book on the desk, cover up, head toward the top of the screen, squeezed thinner (width and height unchanged).
 * Its pose follows the view (bookPose.poseForView): tilted on the desk; brought up, straight, centred and larger when it is
 * waiting to be opened (`focus`) and when open. The pose eases toward its target every frame, so a click in the middle of a move
 * simply turns it around. It leans toward the pointer: a third as much at rest on the desk as while it waits.
 * `open` (0..1) hinges the cover about the spine: the closed object is swapped for the hinged rig (OpenBook) and the whole
 * book slides along its width so the spine ends at the pose's centre and the spread is centred there. It is a number or a
 * ref-like `{ current }` that the frame loop reads (so tweening it does not re-render React).
 * With a case study open the book follows the page's hero slot (liftState.heroRect): it goes up, shrinks and tilts into it,
 * scrolls with the page and is clipped to the scrolling column (liftState.keepRect). Back reverses it.
 */
type Live = number | { current: number };
const live = (v: Live) => (typeof v === "number" ? v : v.current);

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const IDENTITY = new THREE.Matrix4();
const noRaycast = () => null;

/** The book's outline from above, for the dimming sheet laid over it in the chat. */
function makeDimGeometry() {
  const hw = BOOK_SIZE.w / 2;
  const hh = BOOK_SIZE.h / 2;
  const r = 0.035;
  const sh = new THREE.Shape();
  sh.moveTo(-hw + r, -hh);
  sh.lineTo(hw - r, -hh);
  sh.quadraticCurveTo(hw, -hh, hw, -hh + r);
  sh.lineTo(hw, hh - r);
  sh.quadraticCurveTo(hw, hh, hw - r, hh);
  sh.lineTo(-hw + r, hh);
  sh.quadraticCurveTo(-hw, hh, -hw, hh - r);
  sh.lineTo(-hw, -hh + r);
  sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return new THREE.ShapeGeometry(sh, 6);
}

/** The chat's scrim (a dimmed desk, the HTML layer at z 19) lies under the canvas, so its darkness is read off the scrim itself. */
function scrimOpacity(): number {
  const el = document.querySelector(".dchat-scrim");
  return el ? Number.parseFloat(getComputedStyle(el).opacity) || 0 : 0;
}
/** The chat panel's own opacity: the book is cut away behind it only once the panel is fully there, so it never shows an invisible rectangle. */
const PANEL_SOLID = 0.985;

/** At rest on the desk the book tilts toward the pointer by this share of the waiting tilt. */
const REST_TILT = 1 / 3;

export default function DeskBook({ view, dispatch, open, frame }: { view: DeskView; dispatch: (a: DeskAction) => void; open: Live; frame: Frame }) {
  const hit = useHit();
  const root = useRef<THREE.Group>(null);
  const tiltG = useRef<THREE.Group>(null);
  const slide = useRef<THREE.Group>(null);
  const closed = useRef<THREE.Group>(null);
  const openNow = useRef(0);
  const hover = useRef(0);
  const hovered = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const camera = useThree((st) => st.camera) as THREE.OrthographicCamera;
  const size = useThree((st) => st.size);
  // Where a book brought forward sits in this window: the desk's middle, or on a phone the middle of what is visible (a phone's frame is shifted).
  const place = readPlace(frame, size.width, size.height);
  const placeRef = useRef(place);
  placeRef.current = place;
  // Where the chat panel is, in the scene: the book is not drawn there, so only the cup is seen in front of the panel.
  const panelMask = useRef(makeClip());
  // Where the case study's scrolling column is: the book is drawn only inside it.
  const keepMask = useRef(makeClip());
  // The pose the book is easing toward (starts at its target, so opening straight on /work shows the open book at once), the case-study follow (0..1) and the tilt.
  const pose = useRef<BookPoseState>({ ...poseForView(view.kind, place) });
  // How far it has come up toward the camera on a phone, where the open book is smaller than the desk's own scale (so its scale cannot say).
  const lifted = useRef(view.kind === "desk" || view.kind === "resume" || view.kind === "chat" ? 0 : 1);
  const follow = useRef(0);
  const warm = useRef(0);
  const primed = useRef(false);
  const fading = useRef(false);
  const tiltAmt = useRef(0);
  const tilt = useRef({ rx: 0, rz: 0 });
  const dim = useRef<THREE.Mesh>(null);
  const dimGeo = useMemo(() => makeDimGeometry(), []);
  const dimMat = useMemo(() => new THREE.MeshBasicMaterial({ color: SCRIM.color, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }), []);
  // If this unmounts while hovered, give the hover back so the canvas cannot stay pointer-events: auto.
  useEffect(
    () => () => {
      if (hovered.current) {
        hovered.current = false;
        hit.leave();
      }
      clipOff(spreadClip);
      dimGeo.dispose();
      dimMat.dispose();
      bookDim.v = 0;
      heroFollow.mix = 0;
    },
    [hit, hovered, dimGeo, dimMat],
  );
  const H = WORK_SIZE.height;
  const thick = BOOK_SIZE.depth * BOOK_POSE.thicknessScale;
  const p0 = deskToWorld(BOOK_POSE.x, BOOK_POSE.y);

  useFrame((state, dt) => {
    const v = viewRef.current;
    const quick = reducedMotion();
    hover.current += ((hovered.current ? 1 : 0) - hover.current) * (1 - Math.exp(-dt * 12));
    const g = root.current;
    if (!g) return;
    const o = live(open);
    openNow.current = o;
    if (slide.current) slide.current.position.x = OPEN_SLIDE * o;
    if (closed.current) closed.current.visible = o <= 0.001;

    // Ease the pose toward the view's pose.
    const tgt = poseForView(v.kind, placeRef.current);
    const k = quick ? 1 : 1 - Math.exp(-dt * 7);
    const cur = pose.current;
    cur.x += (tgt.x - cur.x) * k;
    cur.y += (tgt.y - cur.y) * k;
    cur.rotDeg += (tgt.rotDeg - cur.rotDeg) * k;
    cur.scale += (tgt.scale - cur.scale) * k;

    // The case study's hero slot, once the page has measured it.
    const isCase = v.kind === "case";
    const hasHero = isCase && heroRect.w > 4 && heroRect.h > 4;
    follow.current += ((hasHero ? 1 : 0) - follow.current) * (quick ? 1 : 1 - Math.exp(-dt * 5));
    if (!hasHero && follow.current < 0.001) follow.current = 0;
    // The open pages show the case's hero image and title while a case is open, and on the flight back (TabletopApp holds the Work index
    // until the book has landed), so they never go blank under the book.
    // The same pages show on a project's own spread in the Work book (TabletopApp writes caseHero.spread as the page turn swaps).
    // A section's static pages (see caseHeroArt) are only for the turn; once it ends the real HTML is up and they go at once.
    // They stay until the real HTML's short fade-in has finished (flip.ART_HOLD_MS), so no frame shows it half-faded over blank paper.
    const sectionArt = !flipState.on && caseHero.slug.startsWith("section:");
    const holdArt = sectionArt && performance.now() - flipState.endedAt <= ART_HOLD_MS;
    if (sectionArt && !holdArt) {
      caseHero.slug = "";
      caseHero.mix = 0;
    }
    if (v.kind === "case") caseHero.slug = v.slug;
    else if (caseHero.spread) caseHero.slug = caseHero.spread;
    const wantCase = caseHero.slug !== "" && (isCase || holdArt || caseHero.held || caseHero.spread !== "");
    // A page turn hides the swap behind the standing leaf, so the pages change quickly then.
    const rate = flipState.on ? 40 : wantCase ? 14 : 9;
    caseHero.mix += ((wantCase ? 1 : 0) - caseHero.mix) * (quick ? 1 : 1 - Math.exp(-dt * rate));
    if (!wantCase && caseHero.mix < 0.002) {
      caseHero.mix = 0;
      caseHero.slug = "";
    }
    // What each page and the turning leaf draw: all the case in `slug` normally; in a page turn each takes its own (see `turnPages`).
    if (flipState.on) {
      const tp = turnPages(flipState.dir, flipState.t, flipState.fromSlug, flipState.toSlug);
      caseHero.leftSlug = tp.left;
      caseHero.rightSlug = tp.right;
      caseHero.frontSlug = tp.front;
      caseHero.backSlug = tp.back;
      // The pages settle where the turn is going, so when it ends nothing fades or pops.
      caseHero.mix = flipState.toSlug ? 1 : 0;
      if (flipState.toSlug) caseHero.slug = flipState.toSlug;
    } else {
      caseHero.leftSlug = caseHero.rightSlug = caseHero.frontSlug = caseHero.backSlug = caseHero.slug;
    }
    heroFollow.mix = follow.current;
    let P: BookPoseState = cur;
    if (follow.current > 0.0005) {
      const f = frameRef.current;
      const a = toDesk(f, heroRect.x, heroRect.y);
      P = mixPose(cur, heroPose({ x: a.x, y: a.y, w: heroRect.w / f.scale, h: heroRect.h / f.scale }), follow.current);
    }
    const w = deskToWorld(P.x, P.y);
    // How far it has come up toward the camera (0 on the desk, 1 waiting or open): higher, so it is drawn over the cup.
    const phone = placeRef.current.phone;
    lifted.current += ((tgt === REST_POSE ? 0 : 1) - lifted.current) * k;
    const up = phone ? Math.min(1, lifted.current) : Math.max(0, Math.min(1, (P.scale - 1) / (READ_SCALE - 1)));
    // The opening sets the book down: held a touch larger above the desk, then landing at its rest pose (the plan's `scale` is exactly 1 once down).
    // It stays invisible, drawn but faded out, until the first few frames have compiled both its opaque and its fading look (so nothing stalls mid-fall).
    const L = opening.state.book;
    warm.current++;
    if (!L.landed || fading.current) {
      const a = warm.current < 4 ? 1 : L.alpha;
      // Once the scene is ready and before this part shows, compile its landed look too, so landing never stalls a frame.
      if (!primed.current && a === 0 && opening.sceneReady) {
        primed.current = true;
        precompileLanded(g, a, state.gl, state.scene, state.camera);
      } else setFade(g, a);
      fading.current = !(L.landed && warm.current >= 4);
    }
    const s = P.scale * (1 + HOVER_LIFT * hover.current) * L.scale;
    g.scale.setScalar(s);
    g.rotation.y = -THREE.MathUtils.degToRad(P.rotDeg);
    g.position.set(w.x, thick / 2 * s + 0.002 + 0.12 * up + 0.03 * hover.current, w.z);

    // It leans toward the pointer about its own middle: fully while it waits, by a third at rest on the desk (so the foil catches the light
    // either way). Not when open, in a case, or under reduced motion and touch.
    const tiltWant = !motionAllowed() || !L.landed ? 0 : v.kind === "focus" ? 1 : v.kind === "desk" ? REST_TILT : 0;
    tiltAmt.current += (tiltWant - tiltAmt.current) * (1 - Math.exp(-dt * 6));
    const want = bookTilt(pointer, tiltAmt.current > 0.001);
    tilt.current.rx += (want.rx * tiltAmt.current - tilt.current.rx) * (1 - Math.exp(-dt * 6));
    tilt.current.rz += (want.rz * tiltAmt.current - tilt.current.rz) * (1 - Math.exp(-dt * 6));
    if (tiltG.current) tiltG.current.rotation.set(tilt.current.rx, 0, tilt.current.rz);

    g.visible = true;

    // In the chat the canvas lies over the scrim, so the book is darkened to the scrim's own darkness, easing with it.
    const dimWant = v.kind === "chat" ? scrimOpacity() : 0;
    bookDim.v += (dimWant - bookDim.v) * (quick ? 1 : 1 - Math.exp(-dt * 14));
    if (bookDim.v < 0.002) bookDim.v = 0;
    dimMat.opacity = SCRIM.alpha * bookDim.v;
    if (dim.current) dim.current.visible = bookDim.v > 0;

    // The open book lies over the cup: its footprint (the back board, the spread's pages and the cover swinging over them, in the book's
    // flat frame, slid with the book) is what the cup is not drawn inside. Closed, nothing is clipped. Continuous in `o`, so it never pops.
    // The camera looks at the middle of the window: the desk's middle, or on a phone the shifted point (CameraRig), so window px map to the scene from there.
    const mid = readCentre(frameRef.current, size.width, size.height);
    const c = deskToWorld(mid.x, mid.y);
    const z = camera.zoom;
    const wx = (px: number) => c.x + (px - size.width / 2) / z;
    const wz = (py: number) => c.z + (py - size.height / 2) / z;
    if (isCase) {
      // The case page covers the whole window: the cup is not drawn over it.
      clipRect(spreadClip, IDENTITY, wx(-2), wx(size.width + 2), wz(-2), wz(size.height + 2));
    } else if (o > 0.001 || (phone && up > 0.001)) {
      g.updateMatrixWorld();
      const hinge = OPEN_SLIDE * o - BOOK_SIZE.w / 2 + BOOK_BOARD / 2;
      const x0 = Math.min(OPEN_SLIDE * o - BOOK_SIZE.w / 2, hinge + (BOOK_SIZE.w - BOOK_BOARD) * Math.cos(Math.PI * o));
      clipRect(spreadClip, g.matrixWorld, x0, OPEN_SLIDE * o + BOOK_SIZE.w / 2, -BOOK_SIZE.h / 2, BOOK_SIZE.h / 2);
    } else clipOff(spreadClip);

    if (isCase && keepRect.on) {
      // Drawn only inside the scrolling column, so the rail and the sticky bar stay clear.
      clipKeep(keepMask.current, wx(keepRect.x0), wx(keepRect.x1), wz(keepRect.y0), wz(keepRect.y1));
      applyClip(g, keepMask.current, false);
    } else {
      // In the chat the panel sits over the book's side of the desk at some window shapes: cut the book (and its tabs) away where the panel is.
      // Only once the panel is fully visible (it fades in after a delay); before that the book would be cut by an invisible rectangle.
      const panel = chatCup.panel;
      if (panel && Number.parseFloat(getComputedStyle(panel).opacity) >= PANEL_SOLID) {
        const r = panel.getBoundingClientRect();
        clipRect(panelMask.current, IDENTITY, wx(r.left), wx(r.right), wz(r.top), wz(r.bottom));
      } else clipOff(panelMask.current);
      applyClip(g, panelMask.current);
    }
  });

  const interactive = () => viewRef.current.kind !== "case" && openNow.current <= 0.5;
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (hovered.current || !interactive() || isBlocked(e)) return;
    hovered.current = true;
    hit.enter();
  };
  const out = () => {
    if (!hovered.current) return;
    hovered.current = false;
    hit.leave();
  };

  return (
    <group ref={root} position={[p0.x, thick / 2, p0.z]}>
      <group ref={tiltG}>
        <mesh ref={dim} geometry={dimGeo} material={dimMat} rotation-x={-Math.PI / 2} position={[0, thick / 2 + 0.004, 0]} renderOrder={5} visible={false} raycast={noRaycast} />
        <group
          aria-label="Work book"
          onPointerOver={over}
          onPointerMove={(e) => (isBlocked(e) || !interactive() ? out() : over(e))}
          onPointerOut={out}
          onClick={(e) => {
            e.stopPropagation();
            if (!interactive() || isBlocked(e)) return;
            dispatch({ type: "clickBook" });
          }}
        >
          {/* Upright book -> flat: -90 deg about X puts the cover on +Y and the head toward -Z (screen up); z squeezes the thickness. */}
          <group ref={slide}>
            <group rotation-x={-Math.PI / 2} scale={[1, 1, BOOK_POSE.thicknessScale]}>
              <group position-y={-H / 2}>
                <group ref={closed}>
                  <WorkBook />
                </group>
                <OpenBook read={() => live(open)} plain={() => viewRef.current.kind === "case"} />
              </group>
            </group>
          </group>
        </group>
        <SlidGroup open={open}>
          <HeroShadow y={-thick / 2 + 0.001} />
        </SlidGroup>
      </group>
    </group>
  );
}

/** Carries the soft shadow along with the book as it slides open. */
function SlidGroup({ open, children }: { open: Live; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.position.x = OPEN_SLIDE * live(open);
  });
  return <group ref={g}>{children}</group>;
}

/** The soft shadow's size: the spread (two pages, the covers) and the room the blur takes past it, in scene units. */
const SHADOW = { hw: BOOK_SIZE.w + 0.01, hh: BOOK_SIZE.h / 2 + 0.01, margin: 0.2, blur: 0.075, alpha: 0.3, drop: 0.035 };

/** A rounded-rectangle shadow baked as an alpha mask: dark inside the spread, fading smoothly to nothing past its edge (no hard line). */
function makeShadowTexture() {
  const W = 256;
  const H = 256;
  const pw = 2 * (SHADOW.hw + SHADOW.margin);
  const ph = 2 * (SHADOW.hh + SHADOW.margin);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const r = 0.04;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = ((x + 0.5) / W - 0.5) * pw;
      const py = ((y + 0.5) / H - 0.5) * ph;
      const qx = Math.abs(px) - (SHADOW.hw - r);
      const qy = Math.abs(py) - (SHADOW.hh - r);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; // signed distance to the rounded rectangle
      const t = THREE.MathUtils.clamp(0.5 - d / (2 * SHADOW.blur), 0, 1);
      const a = t * t * (3 - 2 * t);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 0x21;
      img.data[i + 3] = Math.round(255 * a);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * A soft drop shadow just under the open book while it sits in a case study's hero slot (liftState.heroFollow), so its near-white
 * pages read against the page's own near-white background. Fades in with the follow; nothing on the desk. A child of the book, so it
 * is clipped to the case's column with it.
 */
function HeroShadow({ y }: { y: number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => makeShadowTexture(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }), [tex]);
  useEffect(
    () => () => {
      tex.dispose();
      mat.dispose();
    },
    [tex, mat],
  );
  useFrame(() => {
    const m = heroFollow.mix;
    mat.opacity = SHADOW.alpha * m;
    if (mesh.current) mesh.current.visible = m > 0.002;
  });
  return (
    <mesh ref={mesh} material={mat} rotation-x={-Math.PI / 2} position={[-OPEN_SLIDE, y, SHADOW.drop]} renderOrder={1} raycast={noRaycast} visible={false}>
      <planeGeometry args={[2 * (SHADOW.hw + SHADOW.margin), 2 * (SHADOW.hh + SHADOW.margin)]} />
    </mesh>
  );
}
