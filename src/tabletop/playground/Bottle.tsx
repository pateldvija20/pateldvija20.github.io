import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";
import { BOTTLE_STICKERS, BOTTLE_URL } from "./projects.ts";
import { LIQUID_METAL, createLiquidMetal, studioEnvironment } from "./liquidMetal.ts";

/**
 * HackSVIT's bottle (Dvija, 13 Dec): the Thermos model in liquid metal with the five mascot stickers spread evenly round it.
 * It leans 30° as in the Figma and turns slowly on its own axis so every sticker comes round; holding and dragging spins it
 * (and tips it towards or away), and on letting go it eases back into the slow turn.
 */

const AUTO = 0.45; // rad/s, the idle turn
const HEIGHT = 2.45; // the bottle's height in scene units: about 80% of the stage (Dvija, 13 Dec: "a little bigger")
const LEAN = -Math.PI / 6; // 30°, top to the right
// Each sticker's height up the body (0 bottom, 1 top) and its tilt, so they sit staggered rather than in a ring.
const PLACES = [
  { y: 0.78, roll: 0.12 },
  { y: 0.42, roll: -0.18 },
  { y: 0.66, roll: 0.22 },
  { y: 0.24, roll: -0.08 },
  { y: 0.52, roll: 0.16 },
];

/**
 * The pointer's hold on the bottle. A drag tumbles it freely, like a trackball (Dvija, 13 Dec: "drag the bottle on all axes"): each move turns
 * it about the screen axis at right angles to the move. `pending` is the turn not yet applied (axis × angle), `w` the fling's spin (rad/s) once
 * let go; then it eases back to its standing pose and the idle turn picks up again.
 */
type Drag = { on: boolean; x: number; y: number; t: number; pending: THREE.Vector3; w: THREE.Vector3; vel: number };

const IDENTITY = new THREE.Quaternion();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpW = new THREE.Vector3();
/** Radians of tumble per layout px of drag. */
const TUMBLE = 0.011;

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function BottleScene({ drag }: { drag: MutableRefObject<Drag> }) {
  const gltf = useLoader(GLTFLoader, BOTTLE_URL);
  const maps = useLoader(THREE.TextureLoader, BOTTLE_STICKERS.map((s) => s.url));
  const { gl, scene } = useThree();
  const metal = useMemo(() => createLiquidMetal(), []);
  const spinRef = useRef<THREE.Group>(null);
  const tumbleRef = useRef<THREE.Group>(null);
  const auto = useMemo(() => (reduced() ? 0 : AUTO), []);

  useEffect(() => {
    const env = studioEnvironment(gl);
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

  const built = useMemo(() => {
    const model = gltf.scene.clone(true);
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.material = metal.material;
    });
    // Stand it at the origin, HEIGHT tall.
    const inner = new THREE.Group();
    inner.add(model);
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const mid = box.getCenter(new THREE.Vector3());
    const k = HEIGHT / size.y;
    model.scale.multiplyScalar(k);
    model.position.sub(mid).multiplyScalar(k);
    inner.updateMatrixWorld(true);

    // The stickers: decals projected onto the body (the tall cylinder), round it at even angles.
    const body = (model.getObjectByName("Cylinder001_Thermos_0") ?? model.getObjectByName("Cylinder.001_Thermos_0")) as THREE.Mesh | undefined;
    const decals: THREE.Mesh[] = [];
    if (body) {
      const bb = new THREE.Box3().setFromObject(body);
      const r = (bb.max.x - bb.min.x) / 2;
      const cx = (bb.max.x + bb.min.x) / 2;
      const cz = (bb.max.z + bb.min.z) / 2;
      const span = bb.max.y - bb.min.y;
      BOTTLE_STICKERS.forEach((s, i) => {
        const p = PLACES[i % PLACES.length];
        const a = (i / BOTTLE_STICKERS.length) * Math.PI * 2;
        const w = r * 1.45;
        const pos = new THREE.Vector3(cx + Math.sin(a) * r, bb.min.y + span * p.y, cz + Math.cos(a) * r);
        const geo = new DecalGeometry(body, pos, new THREE.Euler(0, a, p.roll, "YXZ"), new THREE.Vector3(w, (w * s.h) / s.w, r * 1.2));
        const map = maps[i];
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        // Dvija, 14 Dec: still glossy, but a softer clearcoat and less env/specular so the artwork isn't washed out.
        const mat = new THREE.MeshPhysicalMaterial({ map, transparent: true, alphaTest: 0.05, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.25, specularIntensity: 0.4, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
        const d = new THREE.Mesh(geo, mat);
        d.renderOrder = 1;
        decals.push(d);
        inner.add(d);
      });
    }
    return { inner, decals };
  }, [gltf, maps, metal]);

  useEffect(
    () => () => {
      built.decals.forEach((d) => {
        d.geometry.dispose();
        (d.material as THREE.Material).dispose();
      });
      metal.dispose();
    },
    [built, metal],
  );

  useFrame((s, dt) => {
    metal.tick(s.clock.elapsedTime);
    const d = drag.current;
    const spin = spinRef.current;
    const tumble = tumbleRef.current;
    if (!spin || !tumble) return;
    const turn = (v: THREE.Vector3) => {
      const a = v.length();
      if (a > 1e-6) tumble.quaternion.premultiply(tmpQ.setFromAxisAngle(tmpV.copy(v).divideScalar(a), a));
    };
    if (d.on) {
      turn(d.pending);
      d.pending.set(0, 0, 0);
    } else {
      // The fling dies away while the bottle eases back upright to its lean, and the idle turn picks up.
      if (d.w.lengthSq() > 1e-6) {
        turn(tmpW.copy(d.w).multiplyScalar(dt));
        d.w.multiplyScalar(Math.max(0, 1 - dt * 3.2));
      }
      tumble.quaternion.slerp(IDENTITY, Math.min(1, dt * 2.2));
      d.vel += (auto - d.vel) * Math.min(1, dt * 1.6);
      spin.rotation.y += d.vel * dt;
    }
  });

  return (
    <>
      <directionalLight position={[3, 5, 4]} intensity={LIQUID_METAL.keyLightIntensity} />
      <directionalLight position={[-4, 2, -3]} intensity={LIQUID_METAL.rimLightIntensity} />
      <ambientLight intensity={0.35} />
      <group ref={tumbleRef}>
        <group rotation-z={LEAN}>
          <group ref={spinRef} rotation-y={-0.6}>
            <primitive object={built.inner} />
          </group>
        </group>
      </group>
    </>
  );
}

export default function Bottle() {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [dpr, setDpr] = useState(1);
  const drag = useRef<Drag>({ on: false, x: 0, y: 0, t: 0, pending: new THREE.Vector3(), w: new THREE.Vector3(), vel: AUTO });

  // Only draw while it is on screen.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The canvas is sized in layout px (resize.offsetSize), which the book's scale() then stretches: render at the screen's own density.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const fit = () => {
      const s = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
      const next = Math.round(Math.min(2.5, Math.max(1, (window.devicePixelRatio || 1) * s)) * 4) / 4;
      setDpr((d) => (d === next ? d : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div
      ref={host}
      className="pg-bottle"
      role="img"
      aria-label="A black HackSVIT water bottle covered in the five mascot stickers, turning slowly. Drag to tumble it any way."
      onPointerDown={(e) => {
        const d = drag.current;
        d.on = true;
        d.x = e.clientX;
        d.y = e.clientY;
        d.t = performance.now();
        d.w.set(0, 0, 0);
        d.vel = 0; // the idle turn restarts from rest once let go
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d.on) return;
        const now = performance.now();
        const dx = (e.clientX - d.x) * TUMBLE;
        // A touch drag turns it about the upright only: an up-down swipe there scrolls the page (touch-action: pan-y).
        const dy = e.pointerType === "touch" ? 0 : (e.clientY - d.y) * TUMBLE;
        // Moving right turns it about the screen's up axis, moving down about its right axis (y is down on screen, up in the scene).
        const step = tmpV.set(dy, dx, 0);
        d.pending.add(step);
        d.w.copy(step).divideScalar(Math.max(0.008, (now - d.t) / 1000));
        d.x = e.clientX;
        d.y = e.clientY;
        d.t = now;
      }}
      onPointerUp={(e) => {
        drag.current.on = false;
        if (performance.now() - drag.current.t > 80) drag.current.w.set(0, 0, 0); // held still before letting go: no fling
        else drag.current.w.clampLength(0, 9);
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => (drag.current.on = false)}
    >
      <Canvas
        frameloop={visible ? "always" : "never"}
        // Measure the layout box, not the on-screen one: the spread is drawn in frame px under a scale(), so the screen rect would size the
        // canvas a second time (off-size and off-centre); `dpr` then makes up the scale.
        resize={{ offsetSize: true }}
        dpr={dpr}
        camera={{ position: [0, 0, 4.9], fov: 30 }} // Dvija, 14 Dec: ~18% closer so the stickers read (was z 6)
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <Suspense fallback={null}>
          <BottleScene drag={drag} />
        </Suspense>
      </Canvas>
    </div>
  );
}
