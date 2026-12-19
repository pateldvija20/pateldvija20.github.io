import { clinkCheck, makeGate } from "./clink.ts";
import { clink } from "./coinAudio.ts";
import { atRest, clampOffset, pushFor, springStep, type Box, type Spring } from "./spring.ts";
import { attachFall, type DesignCoin, type FallMode } from "./coinFall.ts";
import type { FxEnv } from "./bottles.ts";

/**
 * Billy & Buddy's coins. A coin near the pointer is pushed away (and tilted a little), then springs back when the pointer goes. One rAF loop,
 * running only while something is moving; transforms are written straight to each coin's `transform` attribute. Coins stay inside the jar
 * (frame px, from the Figma: the body and the neck); the falling coin at the top (data-coin 12) moves freely. A hard enough push clinks.
 */

/** The jar's inside in frame px, 16 px in from its walls: the body, and the neck above it. */
const BODY: Box = { l: 137, t: 347, r: 1103, b: 1467 };
const NECK: Box = { l: 359, t: 135, r: 878, b: 1467 };
const FREE_COIN = 12;
const REACH = 330;
const MAX_PUSH = 125;
const MAX_TILT = 13;
const K = 240;
const C = 17;
const KR = 200;
const CR = 16;

interface Coin extends DesignCoin {
  rest: Box;
  bounds: Box | null;
  x: Spring;
  y: Spring;
  r: Spring;
  tx: number;
  ty: number;
  tr: number;
  on: boolean;
  pitch: number;
}

export function attachCoins(svg: SVGSVGElement, env: FxEnv, mode: FallMode = "spread", lp: HTMLElement | null = null): () => void {
  const coins: Coin[] = [];
  svg.querySelectorAll<SVGGElement>("g.bi-coin").forEach((el) => {
    const bb = el.getBBox();
    const i = Number(el.dataset.coin);
    const rest: Box = { l: bb.x, t: bb.y, r: bb.x + bb.width, b: bb.y + bb.height };
    coins.push({
      i,
      el,
      cx: bb.x + bb.width / 2,
      cy: bb.y + bb.height / 2,
      w: bb.width,
      h: bb.height,
      pile: bb.y + bb.height / 2 > 1000,
      sim: false,
      bx: 0,
      by: 0,
      br: 0,
      rest,
      bounds: i === FREE_COIN ? null : rest.t < 331 ? NECK : BODY,
      x: { x: 0, v: 0 },
      y: { x: 0, v: 0 },
      r: { x: 0, v: 0 },
      tx: 0,
      ty: 0,
      tr: 0,
      on: false,
      pitch: Math.random(),
    });
  });
  if (!coins.length) return () => {};
  const gate = makeGate(13 + 1);

  let ptr: { x: number; y: number } | null = null;
  let raf = 0;
  let last = 0;
  let disposed = false;

  const write = (c: Coin) => {
    if (c.on || c.bx || c.by || c.br) c.el.setAttribute("transform", `translate(${(c.bx + c.x.x).toFixed(2)} ${(c.by + c.y.x).toFixed(2)}) rotate(${(c.br + c.r.x).toFixed(3)} ${c.cx.toFixed(1)} ${c.cy.toFixed(1)})`);
    else c.el.removeAttribute("transform");
  };

  function retarget() {
    const small = env.reduced();
    const max = small ? MAX_PUSH * 0.12 : MAX_PUSH;
    const tilt = small ? 0 : MAX_TILT;
    for (const c of coins) {
      if (c.sim) continue;
      if (!ptr) {
        c.tx = c.ty = c.tr = 0;
        continue;
      }
      const p = pushFor(c.cx + c.bx, c.cy + c.by, ptr.x, ptr.y, REACH, max);
      const moved: Box = { l: c.rest.l + c.bx, t: c.rest.t + c.by, r: c.rest.r + c.bx, b: c.rest.b + c.by };
      const lim = c.bounds ? clampOffset(moved, p.dx, p.dy, moved.t < 331 ? NECK : BODY) : { dx: p.dx, dy: p.dy };
      c.tx = lim.dx;
      c.ty = lim.dy;
      c.tr = p.side * p.fall * tilt;
    }
  }

  function frame(now: number) {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
    last = now;
    const scale = env.reduced() ? 0.12 : 1;
    let busy = false;
    for (const c of coins) {
      if (c.sim) continue;
      springStep(c.x, c.tx, K, C, dt);
      springStep(c.y, c.ty, K, C, dt);
      springStep(c.r, c.tr, KR, CR, dt);
      const still = atRest(c.x, c.tx) && atRest(c.y, c.ty) && atRest(c.r, c.tr, 0.02);
      if (still) {
        if (c.on && c.tx === 0 && c.ty === 0 && c.tr === 0) {
          c.x.x = c.y.x = c.r.x = c.x.v = c.y.v = c.r.v = 0;
          c.on = false;
          write(c);
        }
      } else {
        c.on = true;
        busy = true;
        write(c);
        // Speed in full-motion terms, so reduced motion (which moves far less) still clinks.
        const speed = Math.hypot(c.x.v, c.y.v) / scale;
        if (clinkCheck(gate, c.i, speed, now)) clink(c.pitch, Math.min(1, speed / 1100));
      }
    }
    if (busy) raf = requestAnimationFrame(frame);
  }
  const kick = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  const onMove = (e: PointerEvent) => {
    if (!env.shown()) return;
    const m = svg.getScreenCTM();
    if (!m || m.a === 0) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const inside = p.x > -REACH && p.y > -REACH && p.x < 1238.5 + REACH && p.y < 1601.16 + REACH;
    const next = inside ? { x: p.x, y: p.y } : null;
    if (!next && !ptr) return;
    ptr = next;
    retarget();
    kick();
  };
  const onLeave = () => {
    if (!ptr) return;
    ptr = null;
    retarget();
    kick();
  };
  const offFall = attachFall(svg, coins, env, mode, lp, () => {
    retarget();
    kick();
  });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("blur", onLeave);

  return () => {
    disposed = true;
    offFall();
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onMove);
    window.removeEventListener("blur", onLeave);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    for (const c of coins) c.el.removeAttribute("transform");
  };
}
