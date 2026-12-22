import * as THREE from "three";

type Fading = { raw: number; fade: number; transparent: boolean };

/**
 * Fades everything under `root` to `a` (0..1) through its materials' opacity, for the opening, when a part is set down on the desk.
 * Reversible: at 1 every material is given back exactly as it was. The opacity is wrapped, not just set, so a part that writes its own
 * opacity every frame (the cup's floor shadow does) is still faded, whichever of the two runs first. Hand-written shader materials are
 * left alone (they have no opacity of their own). Cheap to call every frame: it only touches what differs.
 *
 * Every material fading separately would let a part's inside layers show through each other for the moment it takes to fade in (the
 * letters on the cover, the page block under it, the sleeve through the lid). So each fading mesh gets a depth-only twin (a child that
 * writes depth and no colour, drawn first): only the front-most faded surface at each pixel then passes the depth test, and the part fades
 * as one piece. The twins are removed, and disposed, when the fade is over.
 */
/**
 * `twins: false` fades without the depth-only twins: for the cup and coaster fading into the dark behind a picked-up book, whose twins would
 * otherwise cut a hole the colour of the dark out of the book wherever the (invisible) cup stands in front of it.
 */
export function setFade(root: THREE.Object3D, a: number, twins = true) {
  if (a >= 1) {
    const twins: THREE.Object3D[] = [];
    root.traverse((o) => {
      if (o.userData.depthTwin) twins.push(o);
    });
    for (const t of twins) {
      t.removeFromParent();
      ((t as THREE.Mesh).material as THREE.Material).dispose();
    }
  }
  root.traverse((o) => {
    if (o.userData.depthTwin) return;
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    if (twins && a < 1 && (o as THREE.Mesh).isMesh && !o.children.some((c) => c.userData.depthTwin)) addTwin(o as THREE.Mesh);
    for (const mat of Array.isArray(m) ? m : [m]) {
      if ((mat as THREE.ShaderMaterial).isShaderMaterial) continue;
      const st = mat.userData.fading as Fading | undefined;
      if (a >= 1) {
        if (!st) continue;
        Object.defineProperty(mat, "opacity", { value: st.raw, writable: true, enumerable: true, configurable: true });
        if (mat.transparent !== st.transparent) {
          mat.transparent = st.transparent;
          mat.needsUpdate = true;
        }
        delete mat.userData.fading;
        continue;
      }
      if (!st) {
        const s: Fading = { raw: mat.opacity, fade: Math.max(0, a), transparent: mat.transparent };
        mat.userData.fading = s;
        Object.defineProperty(mat, "opacity", {
          get: () => s.raw * s.fade,
          set: (v: number) => {
            s.raw = v;
          },
          enumerable: true,
          configurable: true,
        });
        if (!mat.transparent) {
          mat.transparent = true;
          mat.needsUpdate = true;
        }
      } else st.fade = Math.max(0, a);
    }
  });
}

/** Gives `mesh` its depth-only twin, unless it is not a solid surface (a shadow, a glow: transparent and not writing depth anyway). */
function addTwin(mesh: THREE.Mesh) {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const src = mats.find((m) => !(m as THREE.ShaderMaterial).isShaderMaterial && !((m.userData.fading as Fading | undefined)?.transparent ?? m.transparent) && m.depthWrite);
  if (!src) return;
  const twin = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      side: src.side,
      clippingPlanes: src.clippingPlanes,
      clipIntersection: src.clipIntersection,
      // a hair behind, so the real surface (same depth, to the last bit or not) is always in front of its own twin
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  twin.renderOrder = -10;
  twin.raycast = () => {};
  twin.userData.depthTwin = true;
  mesh.add(twin);
}

/**
 * While a part is still hidden at the start of its fade, compiles the look it will land in. A fading part's materials are switched to
 * transparent (another shader program); the opaque ones it goes back to on landing may never have been drawn with the maps and lights
 * they have now, and compiling them then cost a dropped frame mid-opening (about 50 ms as the book landed, 33 ms for the cup). So: put
 * the part back as it rests, compile the scene, and fade it again at `a`, all before this frame is drawn.
 */
export function precompileLanded(root: THREE.Object3D, a: number, gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  setFade(root, 1);
  gl.compile(scene, camera);
  setFade(root, a);
}
