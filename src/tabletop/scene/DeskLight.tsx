import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { chatCup, cupRef } from "./cupState";

/**
 * The studio light the objects were modelled under (a front-on shelf camera), turned to suit the top-down desk.
 *
 * That camera looked along -Z with +Y up; the desk camera looks along -Y with -Z up. Turning the whole rig by -90
 * degrees about X ((x, y, z) becomes desk (x, z, -y)) makes the desk camera see the lights and reflections exactly as the
 * front-on camera did: "in front of the book" is above the desk, and "up" is the top of the screen. So a cover
 * lying on the desk is lit like a cover standing upright: the same key, softbox, rims and RoomEnvironment reflections,
 * which is what makes the foil catch a highlight as the book tilts and the cup sleeve's flutes show.
 * No shadows are cast here (the desk draws its own).
 */
const TURN = new THREE.Euler(-Math.PI / 2, 0, 0);

/** The softbox hangs over the open book's spine mesh (OpenBook tags it): it follows the book wherever it is, open or closed. */
const isTarget = (o: THREE.Object3D): boolean => o.userData.softboxTarget === true;

/** How high above the desk the softbox hangs over the book, and its size (scene units). */
const BOX_HEIGHT = 1.6;
const BOX_SIZE = { w: 0.42, h: 0.26 };
const BOX_LEVEL = 32;

/**
 * A softbox that hangs over the book wherever it is, looking straight down. Seen from above, a flat foil reflects only what is
 * straight over it, so with an environment alone the letters are one flat blue; a box over the book shows in them as a bright
 * patch that slides across the letters when the cover tilts (the reflection moves twice as far as the cover turns).
 */
function Softbox() {
  const ref = useRef<THREE.RectAreaLight>(null);
  const foil = useRef<THREE.Object3D | null>(null);
  const scene = useThree((s) => s.scene);
  const p = useMemo(() => new THREE.Vector3(), []);
  useLayoutEffect(() => {
    RectAreaLightUniformsLib.init();
  }, []);
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    if (!foil.current || !foil.current.parent) {
      foil.current = null;
      scene.traverse((o) => {
        if (!foil.current && isTarget(o)) foil.current = o;
      });
    }
    if (!foil.current) {
      l.intensity = 0;
      return;
    }
    foil.current.getWorldPosition(p);
    // In the chat the cup stands up right under the box's reach and its sleeve would burn out: the box goes off as the cup lifts (and while the panel is up).
    const k = chatCup.panel ? 0 : 1 - THREE.MathUtils.clamp(cupRef.lift, 0, 1);
    l.intensity = BOX_LEVEL * k;
    l.position.set(p.x, BOX_HEIGHT, p.z);
    l.up.set(0, 0, -1);
    l.lookAt(p.x, 0, p.z);
  });
  return <rectAreaLight ref={ref} args={["#FFFFFF", BOX_LEVEL, BOX_SIZE.w, BOX_SIZE.h]} />;
}

export default function DeskLight() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.45;
    scene.environmentRotation.copy(TURN);
    return () => {
      scene.environment = null;
      scene.environmentRotation.set(0, 0, 0);
      env.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return (
    <>
      <Softbox />
      <group rotation={TURN}>
      <hemisphereLight args={["#FFFFFF", "#E8E4DC", 0.4]} />
      <directionalLight position={[-3, 5, 7]} intensity={1.4} />
      <pointLight position={[-1.6, 2.6, 3.2]} intensity={8} distance={0} decay={2} color="#FFF8EE" />
      <directionalLight position={[4, 3, -5]} intensity={1.6} color="#FFF6EA" />
      <directionalLight position={[-5, 4, -4]} intensity={0.8} color="#EAF0FF" />
      <directionalLight position={[5, 1.5, 6]} intensity={0.35} color="#EAF0FF" />
      </group>
    </>
  );
}
