import * as THREE from "three";
import { FLAP_SHADE, SHADOW, foldOf, type Corner, type Pt } from "../flip.ts";

/**
 * The fold's shading, per pixel. The leaf and the shadow it casts used to carry their shade in vertex colours, which steps along a
 * grid wherever the fold cuts a cell. Here the fold line (a point and a normal, in the leaf frame) goes to the shader as uniforms and
 * every fragment works out its own distance to it: the same falloffs as flip.ts (`flapShadow`, `shadowAlphaAt`, FLAP_SHADE), smooth to the pixel.
 */

export type FoldUniforms = {
  uOn: { value: number };
  uM: { value: THREE.Vector2 };
  uN: { value: THREE.Vector2 };
  uWH: { value: THREE.Vector2 };
  uOff: { value: THREE.Vector2 };
  /** Where the roll starts (signed distance from the fold line, negative) and its arc length. */
  uA0: { value: number };
  uRoll: { value: number };
  /** How much of the cast shadow shows: it grows with how high the sheet is lifted (0.3 at a hover peel, 1 at a full bend). */
  uHeight: { value: number };
  uInkFar: { value: THREE.Color };
  uInkNear: { value: THREE.Color };
};

export const makeFoldUniforms = (): FoldUniforms => ({
  uOn: { value: 0 },
  uM: { value: new THREE.Vector2() },
  uN: { value: new THREE.Vector2(1, 0) },
  uWH: { value: new THREE.Vector2(1, 1) },
  uOff: { value: new THREE.Vector2() },
  uA0: { value: 0 },
  uRoll: { value: 0 },
  uHeight: { value: 1 },
  uInkFar: { value: new THREE.Color() },
  uInkNear: { value: new THREE.Color() },
});

const f1 = (n: number) => n.toFixed(5);

const COMMON = /* glsl */ `
uniform float uOn;
uniform vec2 uM;
uniform vec2 uN;
uniform vec2 uWH;
uniform vec2 uOff;
uniform float uA0;
uniform float uRoll;
uniform float uHeight;
float softCover(vec2 p, float soft) {
  float sd = min(min(p.x, uWH.x - p.x), min(p.y, uWH.y - p.y));
  return smoothstep(-soft, soft, sd);
}
float flapShadow(vec2 p) {
  vec2 q = p - uOff;
  float s = dot(uN, q - uM);
  if (s >= 0.0) return 0.0;
  vec2 m = q - 2.0 * s * uN;
  float cover = softCover(m, ${f1(SHADOW.soft)} * uWH.x);
  return cover * (0.55 + 0.45 * exp(s / (0.2 * uWH.x))) * smoothstep(0.0, ${f1(SHADOW.edge)} * uWH.x, -s);
}
`;

/** The leaf's own shade at an original (unfolded) sheet point `p`: the flap's shadow on the kept sheet, and on the flap its dark near the fold and the soft highlight. */
const LEAF_FN = /* glsl */ `
float foldShade(vec2 p, bool back) {
  if (uOn < 0.5) return 1.0;
  float s = dot(uN, p - uM);
  float w = smoothstep(0.0, max(uRoll, 0.0001 * uWH.x), s - uA0);
  float kept = 1.0 - ${f1(SHADOW.flap)} * flapShadow(p);
  float d = max(0.0, s) / uWH.x;
  float flap = 1.0 - ${f1(FLAP_SHADE.dark)} * exp(-d / ${f1(FLAP_SHADE.darkReach)});
  if (back) {
    float k = (d - ${f1(FLAP_SHADE.lightAt)}) / ${f1(FLAP_SHADE.lightWidth)};
    flap *= 1.0 + ${f1(FLAP_SHADE.light)} * exp(-k * k);
  }
  return mix(kept, flap, w);
}
`;

/** Hooks the fold's per-pixel shade into a leaf face (a MeshBasicMaterial with vertex colours and an `aP` attribute: the sheet point before it is folded). */
export function shadeLeafFace(mat: THREE.MeshBasicMaterial, u: FoldUniforms, back: boolean) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uOn: u.uOn, uM: u.uM, uN: u.uN, uWH: u.uWH, uOff: u.uOff, uA0: u.uA0, uRoll: u.uRoll });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aP;\nvarying vec2 vP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = aP;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vP;\n${COMMON}\n${LEAF_FN}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n{ float fs = foldShade(vP, ${back ? "true" : "false"}); diffuseColor.rgb *= vec3(fs, pow(fs, 1.08), pow(fs, 1.2)); }`);
  };
  mat.customProgramCacheKey = () => (back ? "foldleaf-back" : "foldleaf-front");
}

/** The shadow the leaf casts over both pages: one quad, its alpha worked out per pixel (flip.ts `shadowAlphaAt`). */
export function makeShadowMaterial(u: FoldUniforms) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uOn: u.uOn, uM: u.uM, uN: u.uN, uWH: u.uWH, uOff: u.uOff, uA0: u.uA0, uRoll: u.uRoll, uHeight: u.uHeight, uInkFar: u.uInkFar, uInkNear: u.uInkNear },
    vertexShader: /* glsl */ `
      uniform vec2 uWH;
      varying vec2 vP;
      void main() {
        vP = position.xy + vec2(0.0, uWH.y * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkFar;
      uniform vec3 uInkNear;
      varying vec2 vP;
      ${COMMON}
      void main() {
        if (uOn < 0.5) discard;
        float s = dot(uN, vP - uM);
        float strip = ${f1(SHADOW.strip)} * exp(-max(0.0, s) / (${f1(SHADOW.stripReach)} * uWH.x)) * softCover(vP, ${f1(SHADOW.soft)} * uWH.x);
        float shade = ${f1(SHADOW.flap)} * flapShadow(vP);
        float a = (1.0 - (1.0 - strip) * (1.0 - shade)) * uHeight;
        gl_FragColor = vec4(vP.x < 0.0 ? uInkFar : uInkNear, a);
        #include <colorspace_fragment>
      }`,
  });
}

/** Writes the fold for leaf-frame corner `c` (roll `r`) into the uniforms. `off` is the shadow's offset in the leaf frame. */
export function setFoldUniforms(u: FoldUniforms, c: Pt, r: number, W: number, H: number, corner: Corner, dir: 1 | -1) {
  const f = foldOf(c, W, H, corner);
  u.uOn.value = f ? 1 : 0;
  u.uWH.value.set(W, H);
  const rr = Math.max(r, 1e-6);
  u.uA0.value = -(Math.PI * rr) / 2;
  u.uRoll.value = Math.PI * rr;
  u.uHeight.value = Math.min(1, Math.max(0.3, (2 * rr) / (0.18 * W)));
  const height = Math.max(2 * rr, 0.03 * W);
  u.uOff.value.set(dir * 0.54 * height, -0.31 * height);
  if (f) {
    u.uM.value.set(f.M.x, f.M.y);
    u.uN.value.set(f.n.x, f.n.y);
  }
}
