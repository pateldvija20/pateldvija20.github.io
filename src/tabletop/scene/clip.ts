import * as THREE from "three";

/**
 * Clipping by an upright rectangle (a prism: infinite in height), so what lies inside it is not drawn. Four planes with
 * their normals pointing OUT of the rectangle, used with `clipIntersection`: a fragment is discarded only when it is behind
 * all four, that is inside the rectangle. A rectangle with no area (`clipOff`) clips nothing without changing the shader, so
 * switching it on and off never recompiles a material and never pops.
 */

export type ClipPlanes = THREE.Plane[];

export const makeClip = (): ClipPlanes => [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()];

/** Nothing inside: x > 1e6 and x < -1e6 at once. */
export function clipOff(planes: ClipPlanes) {
  planes[0].set(new THREE.Vector3(-1, 0, 0), 1e6);
  planes[1].set(new THREE.Vector3(1, 0, 0), 1e6);
  planes[2].set(new THREE.Vector3(0, 0, -1), 1e6);
  planes[3].set(new THREE.Vector3(0, 0, 1), 1e6);
}

/** Clip the rectangle x0..x1 by z0..z1 in the frame of `m` (a uniformly scaled, rotated, moved frame; its y axis stays up). */
export function clipRect(planes: ClipPlanes, m: THREE.Matrix4, x0: number, x1: number, z0: number, z1: number) {
  planes[0].set(new THREE.Vector3(-1, 0, 0), x0).applyMatrix4(m);
  planes[1].set(new THREE.Vector3(1, 0, 0), -x1).applyMatrix4(m);
  planes[2].set(new THREE.Vector3(0, 0, -1), z0).applyMatrix4(m);
  planes[3].set(new THREE.Vector3(0, 0, 1), -z1).applyMatrix4(m);
}

/** True when the world point is inside the clipped rectangle. */
export function inClip(planes: ClipPlanes, p: THREE.Vector3): boolean {
  return planes.every((pl) => pl.distanceToPoint(p) < 0);
}

/**
 * Keeps only what lies inside the rectangle x0..x1 by z0..z1 (world, upright prism): four planes with their normals pointing IN, used
 * WITHOUT `clipIntersection`, so a fragment behind any one of them is discarded. Pass `intersection = false` to `applyClip` for these.
 */
export function clipKeep(planes: ClipPlanes, x0: number, x1: number, z0: number, z1: number) {
  planes[0].set(new THREE.Vector3(1, 0, 0), -x0);
  planes[1].set(new THREE.Vector3(-1, 0, 0), x1);
  planes[2].set(new THREE.Vector3(0, 0, 1), -z0);
  planes[3].set(new THREE.Vector3(0, 0, -1), z1);
}

/**
 * Gives every material under `root` these planes: as an intersection (discard only what is inside all four, `clipRect`) or, with
 * `intersection = false`, as a keep-inside (discard what is outside any, `clipKeep`). Cheap to call every frame: it only touches what differs.
 */
export function applyClip(root: THREE.Object3D, planes: ClipPlanes | null, intersection = true) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      if (mat.clippingPlanes === planes && (planes === null || mat.clipIntersection === intersection)) continue;
      mat.clippingPlanes = planes;
      mat.clipIntersection = planes !== null && intersection;
      mat.needsUpdate = true;
    }
  });
}

/** The spread (and the chat panel) rectangles the scene shares: written by the book and the chat view, read by the cup. */
export const spreadClip: ClipPlanes = makeClip();
clipOff(spreadClip);

/** The chat panel's rectangle, written by the book each frame while the chat is up; the book and the coaster are cut away inside it. */
export const panelClip: ClipPlanes = makeClip();
clipOff(panelClip);
