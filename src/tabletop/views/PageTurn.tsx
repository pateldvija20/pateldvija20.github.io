import { useEffect, useRef } from "react";
import { BOOK_BOARD, BOOK_POSE, BOOK_SIZE, spreadDesk } from "../bookPose.ts";
import { DP_PER_UNIT, spreadRect, type Frame } from "../deskSpace.ts";
import { nextStopOf, prevStopOf, type DeskAction, type Stop } from "../deskState.ts";
import { clampCorner, dragProgress, dragVerdict, peelLegs, flipState, foldOf, foldPolys, foldSide, peelPoint, requestTurn, type Corner, type Fold, type Pt } from "../flip.ts";
import { PAGE_ASPECT, pageCanvases } from "../scene/caseHeroArt.ts";
import { DARK_GRAIN, paperColor, type PageSide } from "../paper.ts";
import { pageKey } from "../useSectionFlip.ts";
import { rowBySlug } from "../workIndex.ts";
import { backClose } from "../scene/backClose.ts";
import "./pageTurn.css";

/**
 * The printed page as the 3D book draws it (scene/OpenBook: `pageW = w - board / 2`, `pageH = h - 0.004`, scene units), in desk px. The peel and
 * its corner squares are laid on THIS rectangle, not the HTML spread's (which is a little narrower and 32 desk px shorter), so a corner of the fold
 * is the 3D page's own corner pixel and the turn's first frame starts where the peel was.
 */
const PAGE_DP = { w: (BOOK_SIZE.w - BOOK_BOARD / 2) * DP_PER_UNIT, h: (BOOK_SIZE.h - 0.004) * DP_PER_UNIT };
/** The outer-edge strip and the corner square, in desk px at the reading size. */
const EDGE = 18;
const CORNER = 112;

/** A touch screen has no hover: its bottom corners show a small standing peel (pointer this far in) so the edge reads as turnable. */
const TOUCH_AT = 0.2;
/** How long the peel stays up after a click for the 3D leaf to draw its first frames (then it goes whatever happens), ms. */
const HOLD_MAX_MS = 320;

const SECTION_LABEL = { work: "Work", playground: "Playground", writing: "Writing", about: "About" };
const labelOf = (s: Stop) => (s.slug ? (rowBySlug(s.slug)?.title ?? SECTION_LABEL.work) : SECTION_LABEL[s.section]);

type Side = "next" | "prev";
/** One hoverable corner: `want` 0..1 is how far it is asked to peel, `k` how far it has; `pu`/`pv` where the pointer is in the corner square (0 at the page corner), `su`/`sv` the eased copies; `a`/`b` the peel last drawn (shares of the page width), what a click's turn starts from. */
type Peel = { corner: Corner; side: Side; want: number; k: number; pu: number; pv: number; su: number; sv: number; a: number; b: number };

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const isDark = (paper: string) => {
  const [r, g, b] = hex(paper);
  return r * 0.3 + g * 0.59 + b * 0.11 < 128;
};
/** The shadow's ink on a paper, as "r, g, b": a warm brown, the paper's own darker tone, on a light page, a deeper shade of the paper itself on a dark one (never black). */
const inkOf = (paper: string) => (isDark(paper) ? hex(paper).map((v) => Math.max(6, Math.round(v * 0.3))).join(", ") : "58, 44, 32");
/** A catch-light: the grain's warm light on a dark page, the paper's own near-white on a light one. */
const lightOf = (paper: string) => (isDark(paper) ? hex(DARK_GRAIN.light).join(", ") : "253, 254, 255");

type Box = { x: number; y: number; w: number; h: number };
type Art = { left: HTMLCanvasElement; right: HTMLCanvasElement };

const trace = (g: CanvasRenderingContext2D, poly: Pt[], to: (p: Pt) => [number, number]) => {
  g.beginPath();
  poly.forEach((q, i) => {
    const [x, y] = to(q);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  g.closePath();
};

/**
 * Draws one peel on its side's canvas (css px, the canvas already scaled to device px). Back to front: the page beneath, as the next (or
 * previous) spread draws it, cropped to the uncovered corner and shaded where the flap's shadow falls; the flap's cast shadow on the kept
 * page; the flap, the back of the sheet (the page art of its other face), darker toward the fold and lighter toward its tip. Returns the box it touched.
 */
function drawPeel(g: CanvasRenderingContext2D, side: Side, f: Fold, key: string, curKey: string, art: Art | null, dpr: number): Box {
  const { W, H } = f;
  const to = (q: Pt): [number, number] => [side === "next" ? q.x : W - q.x, H - q.y];
  const polys = foldPolys(f);
  // Each part has its own paper: the page beneath is the next spread's page on this side, the flap's back is its other page, and the shadow falls on the current page.
  const sideUnder: PageSide = side === "next" ? "right" : "left";
  const sideBack: PageSide = side === "next" ? "left" : "right";
  const paper = paperColor(key, sideUnder);
  const dark = isDark(paper);
  const ink = inkOf(paper);
  const light = lightOf(paper);
  const paperF = paperColor(key, sideBack);
  const darkF = isDark(paperF);
  const inkF = inkOf(paperF);
  const lightF = lightOf(paperF);
  const paperK = paperColor(curKey, sideUnder === "right" ? "right" : "left");
  const darkK = isDark(paperK);
  const inkK = inkOf(paperK);
  const m = to(f.M);
  // Screen direction from the fold toward the corner that was lifted (the uncovered side).
  const dx = side === "next" ? f.n.x : -f.n.x;
  const dy = -f.n.y;
  const reach = Math.hypot(f.O.x - f.M.x, f.O.y - f.M.y);
  const lin = (len: number, sign: 1 | -1) => g.createLinearGradient(m[0], m[1], m[0] + dx * sign * len, m[1] + dy * sign * len);
  const box = (poly: Pt[]) => {
    const p = poly.map(to);
    return { x0: Math.min(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), x1: Math.max(...p.map((q) => q[0])), y1: Math.max(...p.map((q) => q[1])) };
  };

  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. The page beneath, in the uncovered corner.
  g.save();
  trace(g, polys.revealed, to);
  g.clip();
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  const under = art ? (side === "next" ? art.right : art.left) : null;
  if (under && under.width > 0) {
    const bx = box(polys.revealed);
    const kx = under.width / W;
    const ky = under.height / H;
    const x0 = Math.max(0, bx.x0 - 2);
    const y0 = Math.max(0, bx.y0 - 2);
    const x1 = Math.min(W, bx.x1 + 2);
    const y1 = Math.min(H, bx.y1 + 2);
    g.drawImage(under, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
  }
  // The flap shades the page right beside the fold.
  const sh = lin(Math.max(reach * 1.3, 1), 1);
  sh.addColorStop(0, `rgba(${ink}, ${dark ? 0.34 : 0.24})`);
  sh.addColorStop(0.3, `rgba(${ink}, ${dark ? 0.14 : 0.09})`);
  sh.addColorStop(0.65, `rgba(${ink}, ${dark ? 0.04 : 0.03})`);
  sh.addColorStop(1, `rgba(${ink}, 0)`);
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  g.restore();

  // 2. The flap's shadow on the page it lies over: cast beyond its free edges, soft.
  // One light for everything (as the 3D leaf's): from above and to the left, so a shadow falls down and to the right; low, and as soft as it is long.
  const blur = Math.max(5, 0.032 * W);
  const off = 0.02 * W;
  const BIG = 6000;
  g.save();
  trace(g, polys.kept, to);
  g.clip();
  g.translate(-BIG, 0);
  g.shadowColor = `rgba(${inkK}, ${darkK ? 0.3 : 0.17})`;
  g.shadowBlur = blur * dpr;
  g.shadowOffsetX = (BIG + 0.54 * off) * dpr;
  g.shadowOffsetY = 0.31 * off * dpr;
  g.fillStyle = `rgb(${inkK})`;
  trace(g, polys.flap, to);
  g.fill();
  g.restore();

  // 3. The flap: the back of the sheet.
  g.save();
  trace(g, polys.flap, to);
  g.clip();
  g.fillStyle = paperF;
  g.fillRect(0, 0, W, H);
  const back = art ? (side === "next" ? art.left : art.right) : null;
  if (back && back.width > 0) {
    // canvas px -> sheet point -> where the fold carries it; the back's print runs the other way from the front's.
    const kx = W / back.width;
    const ky = H / back.height;
    const at = (cx: number, cy: number): [number, number] => {
      const px = side === "next" ? W - cx * kx : cx * kx;
      const py = H - cy * ky;
      const s = foldSide(f, { x: px, y: py });
      return to({ x: px - 2 * s * f.n.x, y: py - 2 * s * f.n.y });
    };
    const o = at(0, 0);
    const ex = at(back.width, 0);
    const ey = at(0, back.height);
    g.save();
    g.setTransform(
      (dpr * (ex[0] - o[0])) / back.width,
      (dpr * (ex[1] - o[1])) / back.width,
      (dpr * (ey[0] - o[0])) / back.height,
      (dpr * (ey[1] - o[1])) / back.height,
      dpr * o[0],
      dpr * o[1],
    );
    // Only the part of the print the flap covers.
    const corners = polys.revealed.map((q) => [side === "next" ? ((W - q.x) / W) * back.width : (q.x / W) * back.width, ((H - q.y) / H) * back.height]);
    const sx0 = Math.max(0, Math.min(...corners.map((c) => c[0])) - 2);
    const sy0 = Math.max(0, Math.min(...corners.map((c) => c[1])) - 2);
    const sx1 = Math.min(back.width, Math.max(...corners.map((c) => c[0])) + 2);
    const sy1 = Math.min(back.height, Math.max(...corners.map((c) => c[1])) + 2);
    g.drawImage(back, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0, sy0, sx1 - sx0, sy1 - sy0);
    g.restore();
  }
  // Darker where the paper bends away from the fold, lighter toward its tip, a soft highlight a little way on (the leaf's own FLAP_SHADE).
  const depth = Math.max(Math.hypot(f.C.x - f.M.x, f.C.y - f.M.y), 1);
  const cu = lin(depth, -1);
  cu.addColorStop(0, `rgba(${inkF}, ${darkF ? 0.4 : 0.2})`);
  cu.addColorStop(0.3, `rgba(${inkF}, ${darkF ? 0.12 : 0.05})`);
  cu.addColorStop(0.5, `rgba(${lightF}, ${darkF ? 0.2 : 0})`);
  cu.addColorStop(0.8, `rgba(${inkF}, 0)`);
  cu.addColorStop(1, `rgba(${inkF}, ${darkF ? 0.06 : 0.04})`);
  g.fillStyle = cu;
  g.fillRect(0, 0, W, H);
  g.restore();

  // 4. The edge of the paper, and a thin highlight right at the fold.
  g.lineJoin = "round";
  g.lineWidth = 1;
  g.strokeStyle = darkF ? `rgba(${lightF}, 0.25)` : `rgba(${inkF}, 0.14)`;
  trace(g, polys.flap, to);
  g.stroke();
  const edge = polys.revealed.filter((q) => Math.abs(foldSide(f, q)) < 1e-6).map(to);
  if (edge.length >= 2) {
    g.beginPath();
    g.moveTo(edge[0][0] - dx * -0.9, edge[0][1] - dy * -0.9);
    g.lineTo(edge[1][0] - dx * -0.9, edge[1][1] - dy * -0.9);
    g.strokeStyle = `rgba(${lightF}, ${darkF ? 0.45 : 0.55})`;
    g.stroke();
  }

  const all = box([...polys.flap, ...polys.revealed]);
  const pad = blur * 2 + off + 4;
  return { x: Math.max(0, all.x0 - pad), y: Math.max(0, all.y0 - pad), w: all.x1 - all.x0 + 2 * pad, h: all.y1 - all.y0 + 2 * pad };
}

/**
 * The open book's page edges as controls: a slim strip down each outer edge and a square at each of its four outer corners. Hover or
 * focus a corner and it dog-ears (the same fold the turn is made of: flip.ts), its fold following the pointer, over the spread; a click or
 * tap turns the page on to the next stop (right edge: the next project, then Playground, then About) or back to the one before (left edge)
 * from THAT corner. There is no right edge on About and no left edge on the Work index. `frame` is the spread views' frame.
 * The peel is drawn on a canvas over the page: the real page beneath the corner (the next spread's art, as the 3D book draws it) and the back
 * of the sheet as the flap. A click keeps it up, frozen, until the 3D leaf (scene/OpenBook) has drawn its first frames from the same corner.
 */
export default function PageTurn({ stop: stopNow, frame: frameNow, dispatch, instant, busy, drag }: { stop: Stop; frame: Frame; dispatch: (a: DeskAction) => void; instant: boolean; busy: boolean; drag: { begin: (dir: 1 | -1, corner: Corner) => boolean; release: (commit: boolean) => void } }) {
  // While a turn is under way everything stays as it was, so the peel holds its pages until the leaf has taken over.
  const live = useRef({ stop: stopNow, frame: frameNow });
  if (!busy) live.current = { stop: stopNow, frame: frameNow };
  const { stop, frame } = live.current;
  const d = spreadDesk();
  const r = spreadRect(frame, BOOK_POSE, d.w, d.h);
  const s = frame.scale;
  const next = nextStopOf(stop);
  const prev = prevStopOf(stop);
  const pageW = PAGE_DP.w * s;
  const pageH = PAGE_DP.h * s;
  const dpr = typeof window === "undefined" ? 1 : Math.min(3, window.devicePixelRatio || 1);

  const peels = useRef<Peel[]>(
    (["next", "prev"] as const).flatMap((side) => (["bottom", "top"] as const).map((corner): Peel => ({ corner, side, want: 0, k: 0, pu: 0.5, pv: 0.5, su: 0.5, sv: 0.5, a: 0, b: 0 }))),
  );
  const canvases = useRef<Record<Side, HTMLCanvasElement | null>>({ next: null, prev: null });
  const dirty = useRef<Record<Side, { x: number; y: number; w: number; h: number } | null>>({ next: null, prev: null });
  const geo = useRef({ w: pageW, h: pageH, dpr, cur: "", under: { next: "", prev: "" } });
  geo.current.w = pageW;
  geo.current.h = pageH;
  geo.current.dpr = dpr;
  geo.current.cur = pageKey(stop);
  geo.current.under = { next: next ? pageKey(next) : "", prev: prev ? pageKey(prev) : "" };
  const hold = useRef<number | null>(null);
  const boxEl = useRef<HTMLDivElement>(null);
  type Drag = { dir: Side; corner: Corner; pid: number; x0: number; y0: number; on: boolean; tx: number; ty: number; cx: number; cy: number; c: Pt; samples: { t: number; x: number }[]; raf: number; last: number };
  const dragS = useRef<Drag | null>(null);
  // A drag ends with a click on the same button; that click is not a turn.
  const suppress = useRef(false);
  const render = useRef<() => void>(() => {});
  const wake = useRef<() => void>(() => {});

  // The book's outer pages close it (Dvija, 11 Dec): a click on the first spread's left page, or the last spread's right page, that lands on
  // nothing of its own (a link, a button, a picture that opens) puts the book down.
  const ends = useRef({ first: !prev, last: !next, x: 0, y: 0, w: 0, h: 0 });
  ends.current = { first: !prev, last: !next, x: r.left + r.width / 2 - pageW, y: r.top + r.height / 2 - pageH / 2, w: pageW, h: pageH };
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const c = ends.current;
      if (e.defaultPrevented || e.button !== 0 || (!c.first && !c.last)) return;
      if (e.target instanceof Element && e.target.closest("a, button, input, textarea, select, [role='button'], [data-no-close]")) return;
      if (e.clientY < c.y || e.clientY > c.y + c.h) return;
      const onLeft = e.clientX >= c.x && e.clientX < c.x + c.w;
      const onRight = e.clientX >= c.x + c.w && e.clientX <= c.x + 2 * c.w;
      if (!((c.first && onLeft) || (c.last && onRight))) return;
      // From the last page's right side the book closes from the back (scene/backClose); from the first page's left, by its front cover.
      if (c.last && onRight && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        backClose.on = true;
        backClose.t0 = performance.now();
      }
      dispatch({ type: "back" });
    };
    // Over those same spots the cursor is the close one (index.css --close-cursor), so the page says what a click will do.
    const root = document.documentElement;
    const onMove = (e: PointerEvent) => {
      const c = ends.current;
      let on = e.pointerType === "mouse" && (c.first || c.last) && e.clientY >= c.y && e.clientY <= c.y + c.h;
      if (on) {
        const onLeft = e.clientX >= c.x && e.clientX < c.x + c.w;
        const onRight = e.clientX >= c.x + c.w && e.clientX <= c.x + 2 * c.w;
        on = (c.first && onLeft) || (c.last && onRight);
      }
      if (on && e.target instanceof Element && e.target.closest("a, button, input, textarea, select, [role='button'], [data-no-close]")) on = false;
      if (on !== root.hasAttribute("data-close-cursor")) root.toggleAttribute("data-close-cursor", on);
    };
    window.addEventListener("click", onClick);
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onMove);
      root.removeAttribute("data-close-cursor");
    };
  }, [dispatch]);

  const peelOf = (side: Side, corner: Corner) => peels.current.find((q) => q.side === side && q.corner === corner)!;
  const set = (side: Side, corner: Corner, patch: Partial<Pick<Peel, "want" | "pu" | "pv">>) => {
    if (hold.current !== null) return;
    Object.assign(peelOf(side, corner), patch);
    wake.current();
  };

  useEffect(() => {
    const list = peels.current;
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(hover: none)").matches;
    let raf = 0;
    let last = 0;
    render.current = () => {
      const { w: W, h: H, dpr: ratio, under } = geo.current;
      for (const side of ["next", "prev"] as const) {
        const cv = canvases.current[side];
        const g = cv?.getContext("2d");
        if (!cv || !g) continue;
        const old = dirty.current[side];
        g.setTransform(1, 0, 0, 1, 0, 0);
        if (old) g.clearRect(Math.floor(old.x * ratio), Math.floor(old.y * ratio), Math.ceil(old.w * ratio) + 2, Math.ceil(old.h * ratio) + 2);
        dirty.current[side] = null;
        const key = under[side];
        const cur = geo.current.cur;
        if (!key) continue;
        let art: Art | null = null;
        for (const p of list) {
          if (p.side !== side || p.k < 0.004) continue;
          const { a, b } = peelLegs(p.su, p.sv, p.k);
          const c = clampCorner(peelPoint(p.corner, W, H, a, b), W, H, p.corner);
          const f = foldOf(c, W, H, p.corner);
          if (!f) continue;
          // What a click's turn starts from: this very corner.
          p.a = (f.O.x - c.x) / W;
          p.b = Math.abs(c.y - f.O.y) / W;
          art ??= pageCanvases(key, PAGE_ASPECT);
          const box: Box = drawPeel(g, side, f, key, cur, art, ratio);
          const u = dirty.current[side] as Box | null;
          dirty.current[side] = u ? { x: Math.min(u.x, box.x), y: Math.min(u.y, box.y), w: Math.max(u.x + u.w, box.x + box.w) - Math.min(u.x, box.x), h: Math.max(u.y + u.h, box.y + box.h) - Math.min(u.y, box.y) } : box;
        }
      }
    };
    const step = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      let busyNow = false;
      if (hold.current !== null) {
        // A click turned the page: keep the peel as it was until the leaf has drawn, then let it go at once.
        if ((flipState.on && flipState.leafFrames >= 2) || now - hold.current > HOLD_MAX_MS) {
          hold.current = null;
          for (const p of list) p.want = p.k = 0;
          render.current();
          return;
        }
        render.current();
        raf = requestAnimationFrame(step);
        return;
      }
      for (const p of list) {
        const kk = quick ? 1 : 1 - Math.exp(-dt * 16);
        const kf = quick ? 1 : 1 - Math.exp(-dt * 10);
        p.k += (p.want - p.k) * kk;
        p.su += (p.pu - p.su) * kf;
        p.sv += (p.pv - p.sv) * kf;
        if (Math.abs(p.want - p.k) < 0.002) p.k = p.want;
        else busyNow = true;
        if (Math.abs(p.pu - p.su) > 0.002 || Math.abs(p.pv - p.sv) > 0.002) busyNow = true;
      }
      render.current();
      if (busyNow) raf = requestAnimationFrame(step);
    };
    wake.current = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    };
    // A touch screen shows a small standing peel at the bottom outer corners.
    if (touch) for (const p of list) if (p.corner === "bottom") (p.want = p.k = 1), (p.pu = p.su = p.pv = p.sv = TOUCH_AT);
    render.current();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      wake.current = () => {};
    };
  }, []);

  // The page's size changed (resize, a new stop): redraw what is showing.
  useEffect(() => {
    render.current();
  });

  // The turn is over: the peels start again from nothing.
  useEffect(() => {
    if (busy) return;
    hold.current = null;
    for (const p of peels.current) if (p.k > 0 && !window.matchMedia("(hover: none)").matches) p.want = p.k = 0;
    render.current();
  }, [busy]);

  /** The pointer in the leaf frame (x out from the spine, y up the page), as shares of the page width. */
  const leafPoint = (dir: Side, e: { clientX: number; clientY: number }) => {
    const b = canvases.current[dir]!.getBoundingClientRect();
    const { w: W, h: H } = geo.current;
    const k = W / b.width;
    const sx = (e.clientX - b.left) * k;
    const sy = (e.clientY - b.top) * k;
    return { x: (dir === "next" ? sx : W - sx) / W, y: (H - sy) / W };
  };
  const dragTick = (now: number) => {
    const d = dragS.current;
    if (!d || !d.on) return;
    const dt = Math.min(0.05, (now - d.last) / 1000 || 0.016);
    d.last = now;
    const kf = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1 - Math.exp(-dt * 24);
    d.cx += (d.tx - d.cx) * kf;
    d.cy += (d.ty - d.cy) * kf;
    const { w: W, h: H } = geo.current;
    // C is the pointer, held where the sheet can reach.
    d.c = clampCorner({ x: d.cx * W, y: d.cy * W }, W, H, d.corner);
    flipState.pull = { x: d.c.x / W, y: d.c.y / W };
    flipState.t = dragProgress(d.c, H, d.corner);
    d.raf = requestAnimationFrame(dragTick);
  };
  const dragStart = (d: Drag) => {
    if (!drag.begin(d.dir === "next" ? 1 : -1, d.corner)) return false;
    const { w: W, h: H } = geo.current;
    const p = peelOf(d.dir, d.corner);
    // It takes up from where the hover peel is, so the leaf's first frame is the peel's last.
    const c = p.k > 0.004 ? peelPoint(d.corner, W, H, p.a, p.b) : peelPoint(d.corner, W, H, 0.03, 0.03);
    d.cx = d.tx = c.x / W;
    d.cy = d.ty = c.y / W;
    d.c = c;
    flipState.pull = { x: d.cx, y: d.cy };
    d.on = true;
    d.last = performance.now();
    suppress.current = true;
    if (p.k > 0.004) {
      hold.current = performance.now();
      wake.current();
    }
    if (boxEl.current) boxEl.current.dataset.dragging = "1";
    d.raf = requestAnimationFrame(dragTick);
    return true;
  };
  const dragEnd = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const d = dragS.current;
    if (!d || d.pid !== e.pointerId) return;
    dragS.current = null;
    if (!d.on) return;
    cancelAnimationFrame(d.raf);
    const now = performance.now();
    const recent = d.samples.filter((q) => now - q.t < 110);
    const first = recent[0];
    const lastS = recent[recent.length - 1];
    const vx = first && lastS && lastS.t > first.t ? ((lastS.x - first.x) / (lastS.t - first.t)) * 1000 : 0;
    const commit = !cancelled && dragVerdict(d.c, vx, geo.current.w) === "commit";
    if (commit) dispatch({ type: d.dir === "next" ? "nextSection" : "prevSection" });
    drag.release(commit);
    if (boxEl.current) delete boxEl.current.dataset.dragging;
    window.setTimeout(() => (suppress.current = false), 60);
  };

  const side = (dir: Side, to: Stop | null) => {
    // No page to turn to on this side (the first or last spread): a Close key in the arrow's place closes the book (Dvija, 15 Dec).
    if (!to)
      return (
        <div className={`pt-side pt-${dir}`}>
          <button type="button" className="pt-arrow pt-arrow-close" aria-label="Close the book" title="Close the book" onClick={() => dispatch({ type: "back" })}>
            <span className="pt-key-base" aria-hidden />
            <span className="pt-key-face">Close</span>
          </button>
        </div>
      );
    const label = dir === "next" ? `Turn the page to ${labelOf(to)}` : `Turn back to ${labelOf(to)}`;
    const go = (corner: Corner) => {
      const p = peelOf(dir, corner);
      // The turn starts from where the hover left the corner, and the peel stays up as it is until the leaf has drawn from there.
      requestTurn(corner, p.k > 0.004 ? p.a : 0, p.k > 0.004 ? p.b : 0, performance.now());
      if (p.k > 0.004) {
        hold.current = performance.now();
        wake.current();
      }
      dispatch({ type: dir === "next" ? "nextSection" : "prevSection" });
    };
    const corner = (c: Corner) => {
      const down = (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        dragS.current = { dir, corner: c, pid: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, tx: 0, ty: 0, cx: 0, cy: 0, c: { x: 0, y: 0 }, samples: [], raf: 0, last: 0 };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* no capture: the drag still follows while the pointer is over the corner */
        }
      };
      const move = (e: React.PointerEvent<HTMLButtonElement>) => {
        const d = dragS.current;
        if (d && d.pid === e.pointerId) {
          if (!d.on && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > (e.pointerType === "touch" ? 9 : 5) && !dragStart(d)) dragS.current = null;
          if (dragS.current?.on) {
            const q = leafPoint(dir, e);
            d.tx = q.x;
            d.ty = q.y;
            d.samples.push({ t: performance.now(), x: q.x });
            if (d.samples.length > 12) d.samples.shift();
          }
          return;
        }
        if (e.pointerType === "touch") return;
        const b = e.currentTarget.getBoundingClientRect();
        const du = dir === "next" ? b.right - e.clientX : e.clientX - b.left;
        const dv = c === "bottom" ? b.bottom - e.clientY : e.clientY - b.top;
        set(dir, c, { want: 1, pu: Math.min(1, Math.max(0, du / b.width)), pv: Math.min(1, Math.max(0, dv / b.height)) });
      };
      return (
        <button
          type="button"
          className={`pt-corner pt-${c}`}
          style={{ width: CORNER * s, height: CORNER * s }}
          aria-label={label}
          title={labelOf(to)}
          onPointerDown={down}
          onPointerUp={(e) => dragEnd(e, false)}
          onPointerCancel={(e) => dragEnd(e, true)}
          onPointerEnter={move}
          onPointerMove={move}
          onPointerLeave={() => set(dir, c, { want: 0 })}
          onFocus={() => set(dir, c, { want: 1, pu: 0.5, pv: 0.5 })}
          onBlur={() => set(dir, c, { want: 0 })}
          onClick={() => !suppress.current && go(c)}
        />
      );
    };
    return (
      <div className={`pt-side pt-${dir}`}>
        <canvas ref={(el) => { canvases.current[dir] = el; }} className="pt-peel" width={Math.round(pageW * dpr)} height={Math.round(pageH * dpr)} style={{ width: pageW, height: pageH }} aria-hidden />
        <button type="button" className="pt-edge" style={{ width: EDGE * s }} aria-label={label} title={labelOf(to)} onClick={() => go("bottom")} />
        {/* An arrow in the margin beside the book (Dvija, 14 Dec): a click turns the page, a hover lifts its corner as a hint. */}
        <button
          type="button"
          className="pt-arrow"
          aria-label={label}
          title={labelOf(to)}
          onPointerEnter={() => set(dir, "bottom", { want: 1, pu: 0.35, pv: 0.35 })}
          onPointerLeave={() => set(dir, "bottom", { want: 0 })}
          onClick={() => go("bottom")}
        >
          {/* A keycap like the Playground's up and down keys (Dvija, 15 Dec). */}
          <span className="pt-key-base" aria-hidden />
          <span className="pt-key-face" aria-hidden>
            <svg viewBox="0 0 16 16" aria-hidden>
              <path d={dir === "next" ? "M2 8h12M9 3l5 5-5 5" : "M14 8H2M7 3 2 8l5 5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
        {corner("top")}
        {corner("bottom")}
      </div>
    );
  };

  return (
    <div ref={boxEl} className={`pt-box${instant ? " pt-now" : ""}${busy ? " pt-busy" : ""}`} data-blocks-scene style={{ left: r.left + r.width / 2 - pageW, top: r.top + r.height / 2 - pageH / 2, width: 2 * pageW, height: pageH, ["--gutter" as string]: `${Math.max(0, r.left + r.width / 2 - pageW)}px` }}>
      {side("prev", prev)}
      {side("next", next)}
    </div>
  );
}
