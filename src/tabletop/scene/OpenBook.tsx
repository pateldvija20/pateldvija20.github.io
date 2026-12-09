import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { workSkin } from "../objects/WorkBook";
import { slab } from "../three/materials";
import { BOOK_SIZE, PAGE_COLOR } from "../bookPose.ts";
import { caseHero } from "../caseHero.ts";
import { flipState, leafAngle, leafShape, type LeafShape } from "../flip.ts";
import { CREASE, CREASE_REACH, creaseAlpha } from "../crease.ts";
import { heroFollow } from "./liftState.ts";
import { anyReadyTexture, caseHeroTextures, preloadCaseHeroes, warmCaseHeroes } from "./caseHeroArt.ts";

/**
 * The Work book's hinged rig, in the same upright frame as the closed object (origin at the middle of the foot,
 * cover facing +Z, spine at -X), built from the book's own skin (`workSkin()`):
 * back board, page block, a front cover on a hinge about the spine, the spine itself. When open, the cover lies flat
 * to the left and both halves of the page block are half as thick, so the spread reads as one book with pages on both
 * sides. The pages are flat, unlit warm paper (`PAGE_COLOR`, never pure white), so the HTML spread can sit on them.
 * `open` (0..1) is read in the frame loop through `read`.
 */

const { w, h, depth: t } = BOOK_SIZE;
const ss = THREE.MathUtils.smoothstep;

/** The slab's front lid is material 0, back lid 2, sides 1 (ToyBook's splitCaps). */
function splitCaps(g: THREE.ExtrudeGeometry) {
  const lids = g.groups.find((x) => x.materialIndex === 0)!;
  const sides = g.groups.find((x) => x.materialIndex === 1)!;
  const half = lids.count / 2;
  g.clearGroups();
  g.addGroup(lids.start, half, 2);
  g.addGroup(lids.start + half, half, 0);
  g.addGroup(sides.start, sides.count, 1);
  return g;
}

/** The cover's print runs 0..1 across its face (u from the spine's outer edge), as the skin expects. */
function normaliseUV(g: THREE.BufferGeometry, flipU = false) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = (uv.getX(i) + w / 2) / w;
    uv.setXY(i, flipU ? 1 - u : u, (uv.getY(i) + h / 2) / h);
  }
  uv.needsUpdate = true;
  return g;
}

const noRaycast = () => null;

/** The gutter's shading as a texture: ink at the gradient's alpha, dark in the middle and falling to nothing at both edges (made once). */
function makeCreaseTexture() {
  const W = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = 1;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, 1);
  for (let i = 0; i < W; i++) {
    const d = Math.abs((i + 0.5) / W - 0.5) * 2;
    img.data.set([33, 33, 33, Math.round(creaseAlpha(d) * 255)], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/** Segments across the turning leaf (it bends, so it needs a few). */
const LEAF_N = 24;

/** The leaf: a strip of `LEAF_N` quads from the spine out, its shape and shading written every frame while a page turns. Returns the front-face and back-face geometries (shared positions). */
function makeLeafGeometry(pageH: number) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((LEAF_N + 1) * 2 * 3);
  const col = new Float32Array((LEAF_N + 1) * 2 * 3);
  for (let i = 0; i <= LEAF_N; i++) {
    pos[i * 6 + 1] = -pageH / 2;
    pos[i * 6 + 4] = pageH / 2;
  }
  const idx: number[] = [];
  for (let i = 0; i < LEAF_N; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  // The page's print runs along the leaf: u from the spine out (the right page's own direction) on the front; on the back it runs the other way, as the left page's does.
  const uv = new Float32Array((LEAF_N + 1) * 2 * 2);
  const uvBack = new Float32Array((LEAF_N + 1) * 2 * 2);
  for (let i = 0; i <= LEAF_N; i++) {
    const u = i / LEAF_N;
    uv.set([u, 0, u, 1], i * 4);
    uvBack.set([1 - u, 0, 1 - u, 1], i * 4);
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  // The back face is the same strip with its own uv, sharing the positions and shading.
  const back = new THREE.BufferGeometry();
  back.setAttribute("position", g.attributes.position);
  back.setAttribute("color", g.attributes.color);
  back.setAttribute("uv", new THREE.BufferAttribute(uvBack, 2));
  back.setIndex(g.index);
  return { front: g, back };
}
const meshRaycast = THREE.Mesh.prototype.raycast;

export default function OpenBook({ read, plain }: { read: () => number; plain: () => boolean }) {
  const root = useRef<THREE.Group>(null);
  const hinge = useRef<THREE.Group>(null);
  const spineMesh = useRef<THREE.Mesh>(null);
  const rightBlock = useRef<THREE.Mesh>(null);
  const leftBlock = useRef<THREE.Mesh>(null);
  const rightPage = useRef<THREE.Mesh>(null);
  const leftPage = useRef<THREE.Mesh>(null);
  const leftCase = useRef<THREE.Mesh>(null);
  const rightCase = useRef<THREE.Mesh>(null);
  const leafGroup = useRef<THREE.Group>(null);
  const leafMesh = useRef<THREE.Mesh>(null);
  const leafBack = useRef<THREE.Mesh>(null);
  const leafShadow = useRef<THREE.Mesh>(null);
  const creaseShade = useRef<THREE.Mesh>(null);
  const creaseLine = useRef<THREE.Mesh>(null);
  // Which case's page each surface has its texture from ("" = blank paper); null = nothing yet.
  const shown = useRef<{ left: string | null; right: string | null; front: string | null; back: string | null }>({ left: null, right: null, front: null, back: null });
  const preloaded = useRef(false);
  const warmLeaf = useRef({ done: false, frames: 0 });
  const leafBuf = useRef<LeafShape | null>(null);
  const backMesh = useRef<THREE.Mesh>(null);
  const coverMesh = useRef<THREE.Mesh>(null);
  const wasHidden = useRef<boolean | null>(null);

  const k = useMemo(() => {
    const sk = workSkin();
    const board = sk.board;
    const bevel = Math.min(0.003, board * 0.25);
    const coverGeo = normaliseUV(splitCaps(slab(w, h, board, sk.corner, bevel)));
    const backGeo = normaliseUV(splitCaps(slab(w, h, board, sk.corner, bevel)), true);
    const pw = w - board - 0.01;
    const ph = h - 0.03;
    const pt = t - board * 2 - 0.002;
    const pageW = w - board / 2;
    const pageH = h - 0.004;
    const page = new THREE.MeshBasicMaterial({ color: PAGE_COLOR, toneMapped: false });
    // The case study's hero pages lie over the blank ones (opacity = how much of them shows); the turning leaf and its shadow lie over those.
    const overlay = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
    const leaf = makeLeafGeometry(pageH);
    const creaseMap = makeCreaseTexture();
    const leafMat = (side: THREE.Side) => new THREE.MeshBasicMaterial({ color: PAGE_COLOR, vertexColors: true, side, toneMapped: false });
    return {
      leftCaseMat: overlay(),
      rightCaseMat: overlay(),
      leafGeo: leaf.front,
      leafBackGeo: leaf.back,
      leafFrontMat: leafMat(THREE.FrontSide),
      leafBackMat: leafMat(THREE.BackSide),
      shadowMat: new THREE.MeshBasicMaterial({ color: "#212121", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      // The centre crease: shading into the spine on both pages, and a fine fold line on it (crease.ts, shared with the HTML overlay).
      creaseShadeMat: new THREE.MeshBasicMaterial({ map: creaseMap, transparent: true, depthWrite: false, toneMapped: false }),
      creaseLineMat: new THREE.MeshBasicMaterial({ color: "#212121", transparent: true, opacity: CREASE.line, depthWrite: false, toneMapped: false }),
      pageH,
      board,
      coverGeo,
      backGeo,
      coverMats: [sk.coverFront, sk.coverEdge, sk.coverInside],
      backMats: [sk.coverEdge, sk.coverEdge, sk.backCover],
      blockGeo: new RoundedBoxGeometry(pw, ph, pt, 2, 0.004),
      blockMats: [sk.pageEdge, sk.pageEdge, sk.pageEdge, sk.pageEdge, sk.pageFace, sk.pageFace],
      spineGeo: new RoundedBoxGeometry(board * 1.25, h, t, 4, board * 0.45),
      spineMats: [sk.coverEdge, sk.spine ?? sk.coverEdge, sk.coverEdge, sk.coverEdge, sk.coverEdge, sk.coverEdge],
      pw,
      pt,
      pageGeo: new THREE.PlaneGeometry(pageW, pageH),
      pageW,
      page,
    };
  }, []);

  const hingeX = -w / 2 + k.board / 2;
  const blockBottom = -k.pt / 2; // top of the back board, where both halves of the block start
  const rightX = -w / 2 + k.board + k.pw / 2;
  const leftX = -w / 2 - k.pw / 2;

  useFrame((state) => {
    const o = read();
    const hidden = o <= 0.001;
    if (root.current) root.current.visible = !hidden;
    // While the rig is hidden its meshes must take no click either: R3F raycasts invisible meshes, and these reach a book's width left of the spine.
    if (hidden !== wasHidden.current) {
      wasHidden.current = hidden;
      for (const m of [backMesh, rightBlock, rightPage, leftBlock, leftPage, spineMesh, coverMesh]) if (m.current) m.current.raycast = hidden ? noRaycast : meshRaycast;
    }
    if (hidden) return;
    // Both halves of the block end half as thick, level with each other.
    const f = 1 - 0.5 * ss(o, 0.1, 1);
    const grow = ss(o, 0.55, 1);
    const fl = Math.max(0.001, 0.5 * grow);
    if (hinge.current) {
      hinge.current.rotation.y = -Math.PI * o;
      // Down onto the desk level with the back board once it is over the left.
      hinge.current.position.z = t / 2 - k.board / 2 - (t - k.board) * ss(o, 0.6, 1);
    }
    if (spineMesh.current) {
      spineMesh.current.scale.x = Math.max(0.02, 1 - ss(o, 0.15, 0.7));
      spineMesh.current.visible = o < 0.97;
    }
    if (rightBlock.current) {
      rightBlock.current.scale.z = f;
      rightBlock.current.position.z = blockBottom + (k.pt * f) / 2;
    }
    if (rightPage.current) rightPage.current.position.z = blockBottom + k.pt * f + 0.002;
    if (leftBlock.current) {
      leftBlock.current.visible = grow > 0.001;
      leftBlock.current.scale.z = fl;
      leftBlock.current.position.z = blockBottom + (k.pt * fl) / 2;
    }
    if (leftPage.current) {
      leftPage.current.visible = grow > 0.001;
      leftPage.current.position.z = blockBottom + k.pt * fl + 0.002;
    }

    // Once the book is open, draw the cases' pages in the background so a row's click never meets blank paper.
    if (!preloaded.current && grow > 0.99) {
      preloaded.current = true;
      window.setTimeout(() => preloadCaseHeroes(k.pageH / k.pageW), 300);
    }
    if (grow > 0.99) warmCaseHeroes(state.gl);

    // The case's pages (the hero image left, the title, tag and description right), over the blank paper. Each surface has its own case:
    // during a page turn the right page shows the new page from the start and the left keeps the old until the leaf lands on it, and the
    // leaf carries the real pages (caseHero.*Slug, written by DeskBook).
    const aspect = k.pageH / k.pageW;
    const sh = shown.current;
    const setMap = (mat: THREE.MeshBasicMaterial, tint: boolean, tex: THREE.Texture | null) => {
      mat.map = tex;
      if (tint) mat.color.set(tex ? "#FFFFFF" : PAGE_COLOR);
      mat.needsUpdate = true;
    };
    if (sh.left !== caseHero.leftSlug) {
      sh.left = caseHero.leftSlug;
      setMap(k.leftCaseMat, false, sh.left ? caseHeroTextures(sh.left, aspect).left : null);
    }
    // The real case-study hero has no button, so there the right page is the plain one (no drawn "Read the case study" pill); the
    // project's spread (and the leaf) keep the pill, which the real button lies over.
    const noPill = plain() || heroFollow.mix > 0;
    const rightKey = caseHero.rightSlug ? caseHero.rightSlug + (noPill ? "\0plain" : "") : "";
    if (sh.right !== rightKey) {
      sh.right = rightKey;
      const tex = caseHero.rightSlug ? caseHeroTextures(caseHero.rightSlug, aspect) : null;
      setMap(k.rightCaseMat, false, tex ? (noPill ? tex.rightPlain : tex.right) : null);
    }
    if (sh.front !== caseHero.frontSlug) {
      sh.front = caseHero.frontSlug;
      setMap(k.leafFrontMat, true, sh.front ? caseHeroTextures(sh.front, aspect).right : null);
    }
    if (sh.back !== caseHero.backSlug) {
      sh.back = caseHero.backSlug;
      setMap(k.leafBackMat, true, sh.back ? caseHeroTextures(sh.back, aspect).left : null);
    }
    // In a turn a page either shows its case or is blank paper (the leaf hides the change); otherwise the case fades in and out with `mix`.
    const turningNow = flipState.on;
    const showMix = (slug: string) => (turningNow ? (slug ? 1 : 0) : caseHero.mix);
    const lm = showMix(sh.left ?? "");
    const rm = showMix(caseHero.rightSlug);
    k.leftCaseMat.opacity = lm;
    k.rightCaseMat.opacity = rm;
    if (leftCase.current) {
      leftCase.current.visible = lm > 0.002 && !!sh.left && grow > 0.99;
      leftCase.current.position.z = blockBottom + k.pt * fl + 0.0032;
    }
    if (rightCase.current) {
      rightCase.current.visible = rm > 0.002 && !!caseHero.rightSlug && grow > 0.99;
      rightCase.current.position.z = blockBottom + k.pt * f + 0.0032;
    }

    // The centre crease, on the open spread (over the case's pages, under the leaf).
    const creaseOn = grow > 0.99;
    for (const m of [creaseShade, creaseLine]) {
      if (!m.current) continue;
      m.current.visible = creaseOn;
      m.current.position.z = blockBottom + k.pt * f + (m === creaseShade ? 0.0042 : 0.0044);
    }

    // A page turning: a leaf that swings about the spine, bent so its outer edge leads, shaded as it stands, with its shadow on the page it passes over.
    const turning = flipState.on && grow > 0.99;
    // The first page turn must not stall on compiling the leaf's shaders (with and without a page texture, in the render target the scene draws into):
    // draw the leaf for two frames at a vanishing size, once a page texture exists, so the programs are built before anyone turns a page.
    const wl = warmLeaf.current;
    if (!wl.done && grow > 0.99 && !flipState.on) {
      const tex = anyReadyTexture();
      if (tex) {
        wl.done = true;
        wl.frames = 2;
        k.leafFrontMat.map = tex;
        k.leafBackMat.map = tex;
        k.leafFrontMat.needsUpdate = k.leafBackMat.needsUpdate = true;
        sh.front = sh.back = "\0warm"; // the next frame puts the real maps back
      }
    }
    const warming = wl.frames > 0 && !flipState.on;
    if (wl.frames > 0) wl.frames--;
    if (leafGroup.current) leafGroup.current.scale.setScalar(warming ? 0.0001 : 1);
    if (leafGroup.current) leafGroup.current.visible = turning || warming;
    if (leafShadow.current) leafShadow.current.visible = turning;
    if (turning && leafGroup.current && leafMesh.current) {
      const a = leafAngle(flipState.dir, flipState.t);
      const shape = (leafBuf.current = leafShape(a, flipState.dir, k.pageW, LEAF_N, leafBuf.current ?? undefined));
      const pos = k.leafGeo.attributes.position as THREE.BufferAttribute;
      const col = k.leafGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i <= LEAF_N; i++) {
        pos.setX(i * 2, shape.x[i]);
        pos.setX(i * 2 + 1, shape.x[i]);
        pos.setZ(i * 2, shape.z[i]);
        pos.setZ(i * 2 + 1, shape.z[i]);
        // Near its spine edge the leaf carries the gutter's shade too (arc length from the spine, in the same units as the pages' shading).
        const sh2 = shape.shade[i] * (1 - creaseAlpha((i / LEAF_N) * k.pageW / CREASE_REACH));
        col.setXYZ(i * 2, sh2, sh2, sh2);
        col.setXYZ(i * 2 + 1, sh2, sh2, sh2);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      const z0 = blockBottom + k.pt * f + 0.006;
      leafGroup.current.position.z = z0;
      if (leafShadow.current) {
        const tip = shape.x[LEAF_N];
        const wd = Math.max(0.001, Math.abs(tip));
        leafShadow.current.scale.set(wd, 1, 1);
        leafShadow.current.position.set(hingeX + tip / 2, h / 2, z0 - 0.0025);
        k.shadowMat.opacity = 0.2 * Math.sin(a);
      }
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh ref={backMesh} raycast={noRaycast} geometry={k.backGeo} material={k.backMats} position={[0, h / 2, -t / 2 + k.board / 2]} />
      <mesh ref={rightBlock} raycast={noRaycast} geometry={k.blockGeo} material={k.blockMats} position={[rightX, h / 2, 0]} />
      <mesh ref={rightPage} raycast={noRaycast} geometry={k.pageGeo} material={k.page} position={[hingeX + k.pageW / 2, h / 2, 0]} />
      <mesh ref={leftBlock} raycast={noRaycast} geometry={k.blockGeo} material={k.blockMats} position={[leftX, h / 2, blockBottom]} visible={false} />
      <mesh ref={leftPage} raycast={noRaycast} geometry={k.pageGeo} material={k.page} position={[hingeX - k.pageW / 2, h / 2, 0]} visible={false} />
      <mesh ref={leftCase} raycast={noRaycast} geometry={k.pageGeo} material={k.leftCaseMat} position={[hingeX - k.pageW / 2, h / 2, 0]} visible={false} renderOrder={2} />
      <mesh ref={rightCase} raycast={noRaycast} geometry={k.pageGeo} material={k.rightCaseMat} position={[hingeX + k.pageW / 2, h / 2, 0]} visible={false} renderOrder={2} />
      <mesh ref={leafShadow} raycast={noRaycast} material={k.shadowMat} position={[hingeX, h / 2, 0]} visible={false} renderOrder={3}>
        <planeGeometry args={[1, k.pageH]} />
      </mesh>
      <mesh ref={creaseShade} raycast={noRaycast} material={k.creaseShadeMat} position={[hingeX, h / 2, 0]} visible={false} renderOrder={3}>
        <planeGeometry args={[CREASE_REACH * 2, k.pageH]} />
      </mesh>
      <mesh ref={creaseLine} raycast={noRaycast} material={k.creaseLineMat} position={[hingeX, h / 2, 0]} visible={false} renderOrder={3}>
        <planeGeometry args={[CREASE.lineW, k.pageH]} />
      </mesh>
      <group ref={leafGroup} position={[hingeX, h / 2, 0]} visible={false}>
        <mesh ref={leafMesh} raycast={noRaycast} geometry={k.leafGeo} material={k.leafFrontMat} frustumCulled={false} renderOrder={4} />
        <mesh ref={leafBack} raycast={noRaycast} geometry={k.leafBackGeo} material={k.leafBackMat} frustumCulled={false} renderOrder={4} />
      </group>
      <mesh ref={spineMesh} raycast={noRaycast} geometry={k.spineGeo} material={k.spineMats} position={[-w / 2 + k.board * 0.62, h / 2, 0]} userData={{ softboxTarget: true }} />
      <group ref={hinge} position={[hingeX, h / 2, t / 2 - k.board / 2]}>
        <mesh ref={coverMesh} raycast={noRaycast} geometry={k.coverGeo} material={k.coverMats} position={[w / 2 - k.board / 2, 0, 0]} />
      </group>
    </group>
  );
}
