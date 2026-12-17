import * as THREE from "three";

/**
 * The liquid-metal surface for the HackSVIT bottle (Dvija's shader, 13 Dec): a MeshStandardMaterial whose colour, roughness
 * and normal are bent by an fbm-warped wave pattern (with red/blue channel shift, contour banding and scratches). The pattern
 * is sampled in the mesh's own space so it turns with the bottle.
 */
export const LIQUID_METAL = {
  primaryColor: "#0E0E10",
  secondaryColor: "#0E0E10",
  repetition: 10,
  softness: 1,
  redShift: 1,
  blueShift: 1,
  distortion: 0,
  contour: 0,
  patternAngleDeg: 0,
  projectionSpeed: 0,
  projectionScale: 0.2,
  projectionRotationDeg: 0,
  offset: [0.29, -0.21] as [number, number],
  scratchDepth: 0,
  scratchScale: 0.5,
  scratchInvert: true,
  scratchRotationDeg: 90,
  envIntensity: 0.06, // Dvija, 14 Dec: matte, powder-coated look (was 0.15)
  keyLightIntensity: 3.5,
  rimLightIntensity: 2.5,
};
export type LiquidMetalConfig = typeof LIQUID_METAL;

const NOISE = /* glsl */ `
varying vec3 vLocalPos;
uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uRepetition; uniform float uSoftness;
uniform float uRedShift; uniform float uBlueShift; uniform float uDistortion; uniform float uContour; uniform float uPatternAngle;
uniform float uProjSpeed; uniform float uProjScale; uniform float uProjRotation; uniform vec2 uOffset;
uniform float uScratchDepth; uniform float uScratchScale; uniform float uScratchInvert; uniform float uScratchRotation;
float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float valueNoise3D(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), u.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), u.x), u.y),
             mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), u.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), u.x), u.y), u.z);
}
float fbm3D(vec3 p) { float v = 0.0; float a = 0.5; float f = 1.0; for (int i = 0; i < 4; i++) { v += a * valueNoise3D(p * f); f *= 2.02; a *= 0.5; } return v; }
vec2 rotate2D(vec2 v, float a) { float s = sin(a); float c = cos(a); return mat2(c, -s, s, c) * v; }
float computeLiquidPattern(vec3 pos, float shift) {
  float t = uTime * uProjSpeed;
  vec2 pxy = rotate2D(pos.xy + uOffset, uProjRotation) * max(uProjScale, 0.001);
  vec3 sp = vec3(pxy, pos.z * max(uProjScale, 0.001) + t);
  vec2 rc = rotate2D(sp.xy, uPatternAngle);
  float warp = fbm3D(sp * 2.5 + vec3(shift)) * (0.35 + uDistortion * 2.5);
  float wave = 0.5 + 0.5 * sin((rc.y + warp + shift) * uRepetition);
  if (uContour > 0.001) { float steps = mix(2.0, 16.0, clamp(uContour, 0.0, 1.0)); wave = floor(wave * steps) / steps; }
  float edge = clamp(uSoftness * 0.45, 0.01, 0.49);
  return smoothstep(0.5 - edge, 0.5 + edge, wave);
}
float computeScratchMask(vec3 pos) {
  vec2 s = rotate2D(pos.xy, uScratchRotation) * max(uScratchScale * 40.0, 1.0);
  float a = valueNoise3D(vec3(s.x * 0.15, s.y * 4.5, pos.z * 12.0));
  float b = valueNoise3D(vec3(s.x * 3.5, s.y * 0.15, pos.z * 12.0 + 7.1));
  float m = clamp(mix(a, b, 0.5), 0.0, 1.0);
  if (uScratchInvert > 0.5) m = 1.0 - m;
  return smoothstep(0.55, 0.92, m);
}
`;

export function createLiquidMetal(c: LiquidMetalConfig = LIQUID_METAL) {
  const rad = THREE.MathUtils.degToRad;
  const uniforms = {
    uTime: { value: 0 },
    uColorA: { value: new THREE.Color(c.primaryColor) },
    uColorB: { value: new THREE.Color(c.secondaryColor) },
    uRepetition: { value: c.repetition },
    uSoftness: { value: c.softness },
    uRedShift: { value: c.redShift },
    uBlueShift: { value: c.blueShift },
    uDistortion: { value: c.distortion },
    uContour: { value: c.contour },
    uPatternAngle: { value: rad(c.patternAngleDeg) },
    uProjSpeed: { value: c.projectionSpeed },
    uProjScale: { value: c.projectionScale },
    uProjRotation: { value: rad(c.projectionRotationDeg) },
    uOffset: { value: new THREE.Vector2(...c.offset) },
    uScratchDepth: { value: c.scratchDepth },
    uScratchScale: { value: c.scratchScale },
    uScratchInvert: { value: c.scratchInvert ? 1 : 0 },
    uScratchRotation: { value: rad(c.scratchRotationDeg) },
  };
  const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.primaryColor), metalness: 0.55, roughness: 0.8, envMapIntensity: c.envIntensity });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocalPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocalPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float patR = computeLiquidPattern(vLocalPos, (uRedShift - 1.0) * 0.15);
        float patG = computeLiquidPattern(vLocalPos, 0.0);
        float patB = computeLiquidPattern(vLocalPos, (uBlueShift - 1.0) * -0.15);
        vec3 baseA = mix(uColorA, uColorA * vec3(1.15, 0.95, 0.95), clamp(abs(uRedShift - 1.0), 0.0, 1.0));
        vec3 baseB = mix(uColorB, uColorB * vec3(0.95, 0.95, 1.15), clamp(abs(uBlueShift - 1.0), 0.0, 1.0));
        vec3 shifted = vec3(mix(baseA.r, baseB.r, patR), mix(baseA.g, baseB.g, patG), mix(baseA.b, baseB.b, patB));
        float scratch = computeScratchMask(vLocalPos) * uScratchDepth;
        diffuseColor.rgb = mix(shifted, vec3(0.85), clamp(scratch * 0.35, 0.0, 0.6));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float band = computeLiquidPattern(vLocalPos, 0.0);
        float micro = computeScratchMask(vLocalPos) * uScratchDepth;
        // Dvija, 14 Dec: powder-coated, so a high, near-even roughness (was a glossy 0.08-0.32 band).
        roughnessFactor = clamp(mix(0.76, 0.84, band) + micro * 0.1, 0.7, 0.9);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float nX = computeLiquidPattern(vLocalPos + vec3(0.02, 0.0, 0.0), 0.0) - computeLiquidPattern(vLocalPos - vec3(0.02, 0.0, 0.0), 0.0);
        float nY = computeLiquidPattern(vLocalPos + vec3(0.0, 0.02, 0.0), 0.0) - computeLiquidPattern(vLocalPos - vec3(0.0, 0.02, 0.0), 0.0);
        float sp = computeScratchMask(vLocalPos) * uScratchDepth * 0.25;
        normal = normalize(normal + vec3(nX * 0.35 + sp, nY * 0.35 - sp, 0.0));`,
      );
  };
  material.customProgramCacheKey = () => "liquid-metal-pbr-v2";
  return { material, tick: (t: number) => (uniforms.uTime.value = t), dispose: () => material.dispose() };
}

/** The studio the metal reflects: tall soft strips left and right and a ring above (Dvija's Lightformer rig, as plain meshes). */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#050506");
  const strip = (color: string, k: number, pos: [number, number, number], rotY: number, sx: number, sy: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.rotation.y = rotY;
    m.scale.set(sx, sy, 1);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  strip("#ffffff", 4.5, [-3.5, 1.5, 2.5], Math.PI / 4, 1.2, 7);
  strip("#e8ecff", 3, [3.5, 0.5, 2], -Math.PI / 4, 1, 6);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff").multiplyScalar(2.2), side: THREE.DoubleSide }));
  ring.position.set(0, 4.5, -1.5);
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.04).texture;
  pmrem.dispose();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return tex;
}
