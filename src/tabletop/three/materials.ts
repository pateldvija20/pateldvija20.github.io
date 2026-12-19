import * as THREE from "three";
import { WHITE } from "../shades.ts";

/**
 * The desk's 3D objects are soft, chunky "toy" renders (clay-like, rounded, satin, studio-lit): satin materials with a little
 * clearcoat and sheen, so they pick up soft highlights from the desk light instead of reading flat.
 */
export function toy(color: string, extra: THREE.MeshPhysicalMaterialParameters = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.5,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    sheen: 0.5,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(WHITE[10]),
    ...extra,
  });
}

/** A flat panel with rounded corners, `t` thick along Z, centred; front-face UVs are its x, y. */
export function slab(w: number, h: number, t: number, r: number, bevel = 0.004) {
  const s = new THREE.Shape();
  const x = -w / 2 + bevel;
  const y = -h / 2 + bevel;
  const W = w - bevel * 2;
  const H = h - bevel * 2;
  const rr = Math.min(r, W / 2, H / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + W - rr, y);
  s.quadraticCurveTo(x + W, y, x + W, y + rr);
  s.lineTo(x + W, y + H - rr);
  s.quadraticCurveTo(x + W, y + H, x + W - rr, y + H);
  s.lineTo(x + rr, y + H);
  s.quadraticCurveTo(x, y + H, x, y + H - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  const depth = Math.max(t - bevel * 2, 0.0005);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}
