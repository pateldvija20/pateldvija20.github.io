import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { workSkin } from "../objects/WorkBook";
import { slab } from "../three/materials";
import { BOOK_SIZE } from "../bookPose.ts";
import { caseHero } from "../caseHero.ts";
import { backClose } from "./backClose.ts";
import { FOLD_NX, FOLD_NY, dragPose, flipState, foldGrid, makeFoldGrid, turnCorner, type FoldGrid } from "../flip.ts";
import { makeFoldUniforms, makeShadowMaterial, setFoldUniforms, shadeLeafFace } from "./foldShade.ts";
import { isDarkPage, paperColor, type PageSide } from "../paper.ts";
import { CREASE, gutterParts, gutterRGBA } from "../crease.ts";
import { heroFollow } from "./liftState.ts";
import { phoneRide } from "./phoneRide.ts";
import { anyReadyTexture, caseHeroTextures, preloadCaseHeroes, warmCaseHeroes } from "./caseHeroArt.ts";
import { BLACK, WHITE } from "../shades.ts";

/**
 * The Work book's hinged rig, in the same upright frame as the closed object (origin at the middle of the foot,
 * cover facing +Z, spine at -X), built from the book's own skin (`workSkin()`):
 * back board, page block, a front cover on a hinge about the spine, the spine itself. When open, the cover lies flat
 * to the left and both halves of the page block are half as thick, so the spread reads as one book with pages on both
 * sides. The pages are flat, unlit warm paper (`paperColor`: dark for a project's spread, never pure white or black), so the HTML spread can sit on them.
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

/**
 * The spread's light as a texture, one per pairing of the two pages' papers (made once each): it runs across both pages, edge to edge, from
 * crease.ts `gutterRGBA` (the gutter's shade, the highlight outside it and the soft sheen), the same profile the HTML spreads lay over themselves.
 */
function makeCreaseTexture(leftDark: boolean, rightDark: boolean) {
  const W = 2048;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = 1;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, 1);
  for (let i = 0; i < W; i++) {
    const x = ((i + 0.5) / W) * 2 - 1;
    const [r, g, b, a] = gutterRGBA(x, x < 0 ? leftDark : rightDark);
    img.data.set([Math.round(r), Math.round(g), Math.round(b), Math.round(a * 255)], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

const LW = FOLD_NX + 1;

/** The shadow's ink on a page: the page's own colour pulled down (the desk's #212121 ink on a light page; on a dark page a darker shade of it, never black). */
function shadowInk(key: string, side: PageSide, out: THREE.Color) {
  out.set(paperColor(key, side));
  const lum = out.r * 0.3 + out.g * 0.59 + out.b * 0.11;
  if (lum > 0.5) return out.set("#3A2C20");
  return out.multiplyScalar(0.3);
}

/**
 * The leaf: the whole page as a grid of `FOLD_NX x FOLD_NY` quads, bent and folded every frame while a page turns (flip.ts). Returns the
 * front-face and back-face geometries (shared positions, their own shade and print) and the shadow's, a grid over both pages.
 */
function makeLeafGeometry(pageW: number, pageH: number) {
  const g = new THREE.BufferGeometry();
  const n = LW * (FOLD_NY + 1);
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const colBack = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const uvBack = new Float32Array(n * 2);
  const aP = new Float32Array(n * 2);
  for (let j = 0; j <= FOLD_NY; j++) {
    for (let i = 0; i <= FOLD_NX; i++) {
      const k = j * LW + i;
      pos[k * 3] = (i / FOLD_NX) * pageW;
      pos[k * 3 + 1] = (j / FOLD_NY - 0.5) * pageH;
      // The page's print runs along the leaf: u from the spine out (the right page's own direction) on the front; on the back it runs the other way, as the left page's does.
      uv.set([i / FOLD_NX, j / FOLD_NY], k * 2);
      uvBack.set([1 - i / FOLD_NX, j / FOLD_NY], k * 2);
      // The sheet point this vertex stands for before it is folded (leaf frame): the fragment shader shades by its distance to the fold line.
      aP.set([(i / FOLD_NX) * pageW, (j / FOLD_NY) * pageH], k * 2);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < FOLD_NY; j++) {
    for (let i = 0; i < FOLD_NX; i++) {
      const a = j * LW + i;
      idx.push(a, a + 1, a + LW, a + LW, a + 1, a + LW + 1);
    }
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("aP", new THREE.BufferAttribute(aP, 2));
  g.setIndex(idx);
  const back = new THREE.BufferGeometry();
  back.setAttribute("position", g.attributes.position);
  back.setAttribute("color", new THREE.BufferAttribute(colBack, 3));
  back.setAttribute("uv", new THREE.BufferAttribute(uvBack, 2));
  back.setAttribute("aP", g.attributes.aP);
  back.setIndex(g.index);

  // The shadow is one quad over both pages (leaf frame x from -W to W); its alpha is worked out per pixel by its shader.
  const shadow = new THREE.PlaneGeometry(pageW * 2, pageH);
  return { front: g, back, shadow };
}

/** The shadow's ink on each page, in the leaf frame's sense (`dir`): in it the far page is x < 0 (the left page when the leaf is on the right, the right when it is on the left). */
function setShadowInk(u: ReturnType<typeof makeFoldUniforms>, dir: 1 | -1, leftKey: string, rightKey: string) {
  shadowInk(leftKey, "left", inkLeft);
  shadowInk(rightKey, "right", inkRight);
  u.uInkFar.value.copy(dir > 0 ? inkLeft : inkRight);
  u.uInkNear.value.copy(dir > 0 ? inkRight : inkLeft);
}
const inkLeft = new THREE.Color();
const inkRight = new THREE.Color();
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
  /** The left page's print on the inside of the cover, so it swings with the cover as the book closes or opens (no blank paper shows). */
  const coverPrint = useRef<THREE.Mesh>(null);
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
  const leafBuf = useRef<FoldGrid | null>(null);
  const flipGroup = useRef<THREE.Group>(null);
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
    const pageL = new THREE.MeshBasicMaterial({ color: paperColor(""), toneMapped: false });
    const pageR = new THREE.MeshBasicMaterial({ color: paperColor(""), toneMapped: false });
    // The case study's hero pages lie over the blank ones (opacity = how much of them shows); the turning leaf and its shadow lie over those.
    const overlay = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
    const leaf = makeLeafGeometry(pageW, pageH);
    const fold = makeFoldUniforms();
    const creaseTextures = new Map<string, THREE.CanvasTexture>();
    const creaseTex = (l: boolean, r: boolean) => {
      const key = `${+l}${+r}`;
      let t = creaseTextures.get(key);
      if (!t) creaseTextures.set(key, (t = makeCreaseTexture(l, r)));
      return t;
    };
    // The leaf is cut at the page's top and bottom edge (a tilted fold's flap would swing out past them): two planes, kept in world space each frame.
    const clipLocal = [new THREE.Plane(new THREE.Vector3(0, 1, 0), pageH / 2), new THREE.Plane(new THREE.Vector3(0, -1, 0), pageH / 2)];
    const clip = [new THREE.Plane(), new THREE.Plane()];
    const leafMat = (side: THREE.Side) => {
      const m = new THREE.MeshBasicMaterial({ color: paperColor(""), vertexColors: true, side, toneMapped: false, clippingPlanes: clip });
      shadeLeafFace(m, fold, side === THREE.BackSide);
      return m;
    };
    return {
      leftCaseMat: overlay(),
      rightCaseMat: overlay(),
      leafGeo: leaf.front,
      uvFront: leaf.front.attributes.uv as THREE.BufferAttribute,
      uvBack: leaf.back.attributes.uv as THREE.BufferAttribute,
      leafBackGeo: leaf.back,
      shadowGeo: leaf.shadow,
      leafFrontMat: leafMat(THREE.FrontSide),
      leafBackMat: leafMat(THREE.BackSide),
      fold,
      shadowMat: makeShadowMaterial(fold),
      // The centre crease: shading into the spine on both pages, and a fine fold line on it (crease.ts, shared with the HTML overlay).
      creaseTex,
      creaseShadeMat: new THREE.MeshBasicMaterial({ map: creaseTex(false, false), transparent: true, depthWrite: false, toneMapped: false }),
      creaseLineMat: new THREE.MeshBasicMaterial({ color: "#3A2C20", transparent: true, opacity: CREASE.line, depthWrite: false, toneMapped: false }),
      pageH,
      clip,
      clipLocal,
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
      pageL,
      pageR,
    };
  }, []);

  // The phone's page rides on this right page and is cut by this cover (phoneRide.ts).
  useEffect(() => {
    phoneRide.page = rightPage.current;
    phoneRide.cover = coverMesh.current;
    phoneRide.pageW = k.pageW;
    phoneRide.pageH = k.pageH;
    phoneRide.coverEdge = w / 2;
    return () => {
      phoneRide.page = phoneRide.cover = null;
    };
  }, [k]);

  const hingeX = -w / 2 + k.board / 2;
  const blockBottom = -k.pt / 2; // top of the back board, where both halves of the block start
  const rightX = -w / 2 + k.board + k.pw / 2;
  const leftX = -w / 2 - k.pw / 2;

  useFrame((state) => {
    state.gl.localClippingEnabled = true; // the leaf is cut at the page's edge (see `clip`); on from the start so its shaders are built with it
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
    // Closing from the back the left half lies still, as thick as it was open (the right half comes over onto it).
    const fl = backClose.on ? 0.5 : Math.max(0.001, 0.5 * grow);
    if (hinge.current) {
      hinge.current.rotation.y = -Math.PI * o;
      // Down onto the desk level with the back board once it is over the left.
      // (Closing from the back it stays down, under the left pages, which do not move.)
      const hz = t / 2 - k.board / 2 - (t - k.board) * (backClose.on ? 1 : ss(o, 0.6, 1));
      // Closing from the back the rig swings about the spine line (z 0), which would carry the hinge round with it: held where it lies.
      const pinH = backClose.on ? Math.PI * (1 - o) : 0;
      hinge.current.position.x = hingeX + hz * Math.sin(pinH);
      hinge.current.position.z = hz * Math.cos(pinH);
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
    // The left half shows only once the cover has landed on it: while the cover swings, a page already lying on the left read as a second
    // leaf turning before (or after) the printed one (Dvija, 18 Dec). The cover carries the left page's print until then (coverPrint).
    const leftOn = grow > 0.99 || backClose.on;
    if (leftBlock.current) {
      leftBlock.current.visible = leftOn;
      leftBlock.current.scale.z = fl;
      leftBlock.current.position.z = blockBottom + (k.pt * fl) / 2;
    }
    if (leftPage.current) {
      leftPage.current.visible = leftOn;
      leftPage.current.position.z = blockBottom + k.pt * fl + 0.002;
    }

    // The blank paper of each page, and the gutter's shading, follow the spread each surface shows (dark under a project's pages, so a page whose art has not loaded yet is never a light flash).
    const keyL = flipState.on ? caseHero.leftSlug : caseHero.slug;
    const keyR = flipState.on ? caseHero.rightSlug : caseHero.slug;
    k.pageL.color.set(paperColor(keyL, "left"));
    k.pageR.color.set(paperColor(keyR, "right"));
    const darkL = isDarkPage(keyL, "left");
    const darkR = isDarkPage(keyR, "right");
    const darkGutter = darkL || darkR;
    const wantMap = k.creaseTex(darkL, darkR);
    if (k.creaseShadeMat.map !== wantMap) {
      k.creaseShadeMat.map = wantMap;
      k.creaseShadeMat.needsUpdate = true;
    }
    k.creaseLineMat.color.set(darkGutter ? BLACK[100] : "#3A2C20");
    k.creaseLineMat.opacity = darkGutter ? 0.22 : CREASE.line;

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
    const setMap = (mat: THREE.MeshBasicMaterial, tint: boolean, tex: THREE.Texture | null, key = "", side: PageSide = "left") => {
      mat.map = tex;
      // The leaf's own faces are plain paper when they have no printed page: the paper of the page they stand for (dark for a project's).
      if (tint) mat.color.set(tex ? WHITE[10] : paperColor(key, side));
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
    // The sheet's visible face when it lies flat is the page it is on: turning forward that is the right page (the old one), turning back the left. So
    // back, the faces swap their prints (and their u run the other way, below).
    const back = flipState.dir < 0;
    const upSlug = back ? caseHero.backSlug : caseHero.frontSlug;
    const downSlug = back ? caseHero.frontSlug : caseHero.backSlug;
    const upKey = upSlug + (back ? "\0L" : "\0R");
    const downKey = downSlug + (back ? "\0R" : "\0L");
    if (sh.front !== upKey) {
      sh.front = upKey;
      setMap(k.leafFrontMat, true, upSlug ? caseHeroTextures(upSlug, aspect)[back ? "left" : "right"] : null, upSlug, back ? "left" : "right");
    }
    if (sh.back !== downKey) {
      sh.back = downKey;
      setMap(k.leafBackMat, true, downSlug ? caseHeroTextures(downSlug, aspect)[back ? "right" : "left"] : null, downSlug, back ? "right" : "left");
    }
    const uvUp = back ? k.uvBack : k.uvFront;
    const uvDown = back ? k.uvFront : k.uvBack;
    if (k.leafGeo.attributes.uv !== uvUp) {
      k.leafGeo.setAttribute("uv", uvUp);
      k.leafBackGeo.setAttribute("uv", uvDown);
    }
    // In a turn a page either shows its case or is blank paper (the leaf hides the change); otherwise the case fades in and out with `mix`.
    const turningNow = flipState.on;
    const showMix = (slug: string) => (turningNow ? (slug ? 1 : 0) : caseHero.mix);
    const lm = showMix(sh.left ?? "");
    const rm = showMix(caseHero.rightSlug);
    k.leftCaseMat.opacity = lm;
    k.rightCaseMat.opacity = rm;
    if (leftCase.current) {
      // Closing from the back the pages stay printed as the right half swings over them (backClose).
      leftCase.current.visible = lm > 0.002 && !!sh.left && (grow > 0.99 || backClose.on);
      leftCase.current.position.z = blockBottom + k.pt * fl + 0.0032;
    }
    if (coverPrint.current) coverPrint.current.visible = lm > 0.002 && !!sh.left && !backClose.on && grow <= 0.99 && o > 0.001;
    if (rightCase.current) {
      // Printed until the cover has come over it (Dvija, 12 Dec: no blank page while the book closes or opens).
      rightCase.current.visible = rm > 0.002 && !!caseHero.rightSlug && o > 0.001;
      rightCase.current.position.z = blockBottom + k.pt * f + 0.0032;
    }

    // Closing from the back, the whole rig swings about the spine (DeskBook): the left half is turned back by the same angle about the same line,
    // so it lies where it was while the right half comes over onto it.
    const pin = backClose.on ? Math.PI * (1 - o) : 0;
    const cx = hingeX - k.pageW / 2;
    for (const m of [leftBlock, leftPage, leftCase]) {
      const mesh = m.current;
      if (!mesh) continue;
      const rx = cx - hingeX;
      const rz = mesh.position.z;
      mesh.rotation.y = pin;
      mesh.position.x = hingeX + rx * Math.cos(pin) + rz * Math.sin(pin);
      mesh.position.z = -rx * Math.sin(pin) + rz * Math.cos(pin);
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
    if (leafShadow.current) leafShadow.current.visible = turning || warming;
    if (turning && leafGroup.current && leafMesh.current) {
      const dir = flipState.dir;
      leafGroup.current.updateWorldMatrix(true, false);
      for (let q = 0; q < 2; q++) k.clip[q].copy(k.clipLocal[q]).applyMatrix4(leafGroup.current.matrixWorld);
      // Dragged by the corner (views/PageTurn): the leaf follows the pointer, and on release swings on from there; otherwise the turn's own path.
      const pull = flipState.pull;
      const { c, r } = pull
        ? dragPose({ x: pull.x * k.pageW, y: pull.y * k.pageW }, flipState.finCommit, flipState.fin, k.pageW, k.pageH, flipState.corner)
        : turnCorner(flipState.t, flipState.lift, k.pageW, k.pageH, flipState.corner, flipState.peelA, flipState.peelB);
      const grid = (leafBuf.current = foldGrid(c, r, k.pageW, k.pageH, flipState.corner, dir, leafBuf.current ?? makeFoldGrid(), false));
      setFoldUniforms(k.fold, c, r, k.pageW, k.pageH, flipState.corner, dir);
      setShadowInk(k.fold, dir, caseHero.leftSlug, caseHero.rightSlug);
      flipState.leafFrames++;
      // The leaf's sheet is built in a frame with x out from the spine; a leaf on the left page is that frame mirrored.
      if (flipGroup.current) flipGroup.current.scale.x = dir;
      const pos = k.leafGeo.attributes.position as THREE.BufferAttribute;
      const col = k.leafGeo.attributes.color as THREE.BufferAttribute;
      const colBack = k.leafBackGeo.attributes.color as THREE.BufferAttribute;
      // The spread's light (crease.ts): the gutter's shade always rides the leaf's spine edge; the highlight and sheen only while the leaf
      // lies (nearly) flat, easing out as it lifts and back in as it lands, so a page goes from bent to flat with its light, not a pop.
      const tt = flipState.pull ? 0 : flipState.t;
      const ease = (a: number, b: number, v: number) => {
        const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
        return u * u * (3 - 2 * u);
      };
      const flatW = Math.max(1 - ease(0, 0.22, tt), ease(0.78, 1, tt));
      const darkF = isDarkPage(caseHero.frontSlug, dir === 1 ? "right" : "left");
      const darkB = isDarkPage(caseHero.backSlug, dir === 1 ? "left" : "right");
      for (let j = 0; j <= FOLD_NY; j++) {
        for (let i = 0; i <= FOLD_NX; i++) {
          const q = j * LW + i;
          pos.setXYZ(q, grid.x[q], grid.y[q] - k.pageH / 2, grid.z[q]);
          // Near its spine edge the leaf carries the gutter's shade too (arc length from the spine, in the same units as the pages' shading).
          // The shade multiplies in warm: the paper's darker tone takes more from the blue, so a shaded page is warm, not grey.
          const x = i / FOLD_NX;
          const f = grid.front[q];
          const b = grid.back[q];
          const light = (p: ReturnType<typeof gutterParts>, ch: 0 | 1 | 2) => (1 - p.aS * (1 - p.ink[ch] / 255)) * (1 + p.aH * flatW * 0.6 * (p.hi[ch] / 255));
          const pf = gutterParts(x, darkF);
          const pb = gutterParts(x, darkB);
          col.setXYZ(q, f * light(pf, 0), f ** 1.08 * light(pf, 1), f ** 1.2 * light(pf, 2));
          colBack.setXYZ(q, b * light(pb, 0), b ** 1.08 * light(pb, 1), b ** 1.2 * light(pb, 2));
        }
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      colBack.needsUpdate = true;
      leafGroup.current.position.z = blockBottom + k.pt * f + 0.006;
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh ref={backMesh} raycast={noRaycast} geometry={k.backGeo} material={k.backMats} position={[0, h / 2, -t / 2 + k.board / 2]} />
      <mesh ref={rightBlock} raycast={noRaycast} geometry={k.blockGeo} material={k.blockMats} position={[rightX, h / 2, 0]} />
      <mesh ref={rightPage} raycast={noRaycast} geometry={k.pageGeo} material={k.pageR} position={[hingeX + k.pageW / 2, h / 2, 0]} />
      <mesh ref={leftBlock} raycast={noRaycast} geometry={k.blockGeo} material={k.blockMats} position={[leftX, h / 2, blockBottom]} visible={false} />
      <mesh ref={leftPage} raycast={noRaycast} geometry={k.pageGeo} material={k.pageL} position={[hingeX - k.pageW / 2, h / 2, 0]} visible={false} />
      <mesh ref={leftCase} raycast={noRaycast} geometry={k.pageGeo} material={k.leftCaseMat} position={[hingeX - k.pageW / 2, h / 2, 0]} visible={false} renderOrder={2} />
      <mesh ref={rightCase} raycast={noRaycast} geometry={k.pageGeo} material={k.rightCaseMat} position={[hingeX + k.pageW / 2, h / 2, 0]} visible={false} renderOrder={2} />
      <mesh ref={creaseShade} raycast={noRaycast} material={k.creaseShadeMat} position={[hingeX, h / 2, 0]} visible={false} renderOrder={3}>
        <planeGeometry args={[k.pageW * 2, k.pageH]} />
      </mesh>
      <mesh ref={creaseLine} raycast={noRaycast} material={k.creaseLineMat} position={[hingeX, h / 2, 0]} visible={false} renderOrder={3}>
        <planeGeometry args={[CREASE.lineW, k.pageH]} />
      </mesh>
      <group ref={leafGroup} position={[hingeX, h / 2, 0]} visible={false}>
        <group ref={flipGroup}>
          <mesh ref={leafShadow} raycast={noRaycast} geometry={k.shadowGeo} material={k.shadowMat} position={[0, 0, -0.0025]} frustumCulled={false} renderOrder={3} />
          <mesh ref={leafMesh} raycast={noRaycast} geometry={k.leafGeo} material={k.leafFrontMat} frustumCulled={false} renderOrder={4} />
          <mesh ref={leafBack} raycast={noRaycast} geometry={k.leafBackGeo} material={k.leafBackMat} frustumCulled={false} renderOrder={4} />
        </group>
      </group>
      <mesh ref={spineMesh} raycast={noRaycast} geometry={k.spineGeo} material={k.spineMats} position={[-w / 2 + k.board * 0.62, h / 2, 0]} userData={{ softboxTarget: true }} />
      <group ref={hinge} position={[hingeX, h / 2, t / 2 - k.board / 2]}>
        <mesh ref={coverMesh} raycast={noRaycast} geometry={k.coverGeo} material={k.coverMats} position={[w / 2 - k.board / 2, 0, 0]} />
        <mesh ref={coverPrint} raycast={noRaycast} geometry={k.pageGeo} material={k.leftCaseMat} position={[k.pageW / 2, 0, -k.board / 2 - 0.0008]} rotation-y={Math.PI} visible={false} renderOrder={2} />
      </group>
    </group>
  );
}
