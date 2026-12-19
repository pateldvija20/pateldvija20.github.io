import { caseHero } from "../../../caseHero.ts";
import { flipState } from "../../../flip.ts";
import { billyCoinsAreIn, setBillyCoinsIn } from "../spreadArt.ts";
import type { FxEnv } from "./bottles.ts";
import { clinkCheck, makeGate } from "./clink.ts";
import { clink } from "./coinAudio.ts";
import { JAR, isStill, onJarFrame, makeBody, makeField, raise, resetField, stepBody, topUnder, type Body, type Field, type Shape } from "./coinPhysics.ts";

/**
 * Billy & Buddy's coins falling into the jar. On arrival the thirteen drawn coins start above the page and drop in one after another (the
 * eight in the pile land at their drawn places, the others settle on top of it); a click on the page drops one more, which lands on the pile,
 * and once the pile reaches the mouth, spills over the rim and off the bottom of the page. One rAF loop, only while something moves; the
 * transforms are written straight onto the SVG. The maths is in coinPhysics.ts.
 */

export type FallMode = "spread" | "index" | "sheet";

/** What coins.ts knows about each drawn coin. */
export interface DesignCoin {
  i: number;
  el: SVGGElement;
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Part of the drawn pile (rests on the floor of the jar); the rest hang in the air in the drawing. */
  pile: boolean;
  /** True while the fall below drives it (the pointer push waits). */
  sim: boolean;
  /** Where it ended up, relative to where it is drawn. */
  bx: number;
  by: number;
  br: number;
  pitch: number;
}

interface Item {
  id: number;
  el: SVGGElement;
  b: Body;
  start: number;
  fin: boolean;
  design: DesignCoin | null;
  cx: number;
  cy: number;
  scale: number;
  pitch: number;
}

const FRAME_W = 1238.5;
const FRAME_H = 1601.16;
const MAX_EXTRA = 120;
const SPAWN_GAP = 70;
const MAX_QUEUE = 60;
const HOLD_MS = 300;
const MOVE_PX = 6;
/** Watches for the book leaving Billy & Buddy after its spread has gone (module-wide: one spread at a time). */
let resetTimer = 0;
const SETTLE_WAIT = 260;
const START_DELAY = 120;
/** Drawn height to physics thickness, and drawn width to physics width. */
const shapeOf = (w: number, h: number, s = 1): Shape => ({ hw: (w / 2) * 0.95 * s, hh: h * 0.19 * s, vh: (h / 2) * s });

export function attachFall(svg: SVGSVGElement, coins: DesignCoin[], env: FxEnv, mode: FallMode, lp: HTMLElement | null, changed: () => void): () => void {
  const field: Field = makeField();
  const gate = makeGate(300);
  const piles = coins.filter((c) => c.pile);
  const parent = coins[0]!.el.parentNode as SVGGElement;
  const home = [...coins].sort((a, b) => a.i - b.i);
  const items: Item[] = [];
  const queue: { x: number }[] = [];
  let extras: Item[] = [];
  let nextId = 13;
  let raf = 0;
  let last = 0;
  let lastSpawn = 0;
  let arriving = false;
  let disposed = false;
  let wait = 0;
  let rafWait = 0;
  let startTimer = 0;
  let spawnSeq = 0;

  const rnd = (a: number, b: number) => a + Math.random() * (b - a);

  function writeDesign(it: Item) {
    const c = it.design!;
    it.el.setAttribute("transform", `translate(${(it.b.x - c.cx).toFixed(2)} ${(it.b.y - c.cy).toFixed(2)}) rotate(${it.b.rot.toFixed(2)} ${c.cx.toFixed(1)} ${c.cy.toFixed(1)})`);
  }
  function writeExtra(it: Item) {
    const b = it.b;
    it.el.setAttribute("transform", `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)}) rotate(${b.rot.toFixed(2)}) scale(${it.scale.toFixed(3)}) translate(${-it.cx} ${-it.cy})`);
  }
  const write = (it: Item) => (it.design ? writeDesign(it) : writeExtra(it));

  function seed() {
    resetField(field);
    for (const c of piles) raise(field, c.cx, c.cy, shapeOf(c.w, c.h));
  }

  function clearExtras() {
    for (const e of extras) e.el.remove();
    extras = [];
    queue.length = 0;
    for (let k = items.length - 1; k >= 0; k--) if (!items[k]!.design) items.splice(k, 1);
  }

  function clearDesign() {
    window.clearTimeout(startTimer);
    for (let k = items.length - 1; k >= 0; k--) if (items[k]!.design) items.splice(k, 1);
    for (const c of coins) {
      c.sim = false;
      c.bx = c.by = c.br = 0;
    }
    for (const c of home) parent.appendChild(c.el);
  }

  function kick() {
    if (!raf && !disposed) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  /** The coins are above the page, out of sight, ready to fall. */
  function hide() {
    clearDesign();
    clearExtras();
    arriving = true;
    for (const c of coins) {
      c.sim = true;
      c.el.setAttribute("transform", `translate(0 ${-(c.cy + c.h)})`);
    }
  }

  function play() {
    if (disposed) return;
    window.clearTimeout(startTimer);
    hide();
    seed();
    const mid = coins.filter((c) => !c.pile && c.i !== 12).sort((a, b) => b.cy - a.cy);
    const order = [...[...piles].sort((a, b) => b.cy - a.cy), ...mid, ...coins.filter((c) => c.i === 12)];
    const t0 = performance.now() + START_DELAY;
    let at = t0;
    order.forEach((c, k) => {
      parent.appendChild(c.el);
      const s = shapeOf(c.w, c.h);
      const x = Math.min(JAR.neckR - s.hw, Math.max(JAR.neckL + s.hw, c.cx));
      const spin = k % 2 ? 1 : -1;
      const b = makeBody(x, -(c.h / 2) - 30, s, {
        spin,
        rot: spin * rnd(6, 14),
        vrot: -spin * rnd(20, 60),
        floor: c.pile ? c.cy : undefined,
        tx: c.pile ? c.cx : undefined,
      });
      items.push({ id: c.i, el: c.el, b, start: at, fin: false, design: c, cx: c.cx, cy: c.cy, scale: 1, pitch: c.pitch });
      at += rnd(70, 120);
    });
    kick();
  }

  function finishDesign(it: Item) {
    const c = it.design!;
    c.bx = it.b.x - c.cx;
    c.by = it.b.y - c.cy;
    c.br = it.b.rot;
    c.sim = false;
    it.fin = true;
    if (!items.some((o) => o.design && !o.fin)) {
      arriving = false;
      // The 3D book's page now shows the coins in the jar too, so leaving for the case study (or turning away) keeps it as it was.
      if (mode === "spread") setBillyCoinsIn(true);
    }
    changed();
  }

  const clinkFor = (it: Item, impact: number, now: number) => {
    if (it.id >= gate.armed.length) return;
    clinkCheck(gate, it.id, 0, now);
    if (clinkCheck(gate, it.id, impact, now)) clink(it.pitch, Math.min(1, impact / 2600));
  };

  function tick(now: number) {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (queue.length && now - lastSpawn >= SPAWN_GAP) {
      lastSpawn = now;
      create(queue.shift()!.x, now);
    }
    let busy = queue.length > 0;
    for (let k = items.length - 1; k >= 0; k--) {
      const it = items[k]!;
      if (it.fin) continue;
      busy = true;
      if (now < it.start) continue;
      const impact = stepBody(field, it.b, dt);
      if (impact > 0) clinkFor(it, impact, now);
      if (it.b.mode === "gone") {
        it.el.remove();
        items.splice(k, 1);
        extras = extras.filter((e) => e !== it);
        continue;
      }
      write(it);
      if (isStill(it.b)) {
        if (it.design) finishDesign(it);
        else it.fin = true;
      }
    }
    if (busy) raf = requestAnimationFrame(tick);
  }

  /** A fresh coin, a clone of one of the pile's, above the jar. */
  function create(x: number, now: number): Item | null {
    const t = piles[Math.floor(Math.random() * piles.length)];
    if (!t) return null;
    const el = t.el.cloneNode(true) as SVGGElement;
    el.removeAttribute("data-coin");
    el.removeAttribute("transform");
    el.setAttribute("class", "bi-extra");
    parent.appendChild(el);
    const scale = rnd(0.86, 1);
    const s = shapeOf(t.w, t.h, scale);
    const spin = Math.random() < 0.5 ? -1 : 1;
    const restRot = rnd(-8, 8);
    const px = Math.min(JAR.neckR - s.hw, Math.max(JAR.neckL + s.hw, x));
    const b = makeBody(px, -s.vh - 30, s, { spin, restRot, rot: restRot + spin * rnd(8, 18), vrot: -spin * rnd(0, 40) });
    const it: Item = { id: nextId++ % 280 + 13, el, b, start: now, fin: false, design: null, cx: t.cx, cy: t.cy, scale, pitch: Math.random() };
    items.push(it);
    extras.push(it);
    writeExtra(it);
    cull();
    return it;
  }

  /** Instead of a fall (reduced motion): the coin simply sits where it would have landed. */
  function placeNow(x: number) {
    const it = create(x, 0);
    if (!it) return;
    for (let n = 0; n < 900 && it.b.mode !== "gone" && !isStill(it.b); n++) stepBody(field, it.b, 1 / 60);
    if (it.b.mode === "gone") {
      it.el.remove();
      items.splice(items.indexOf(it), 1);
      extras = extras.filter((e) => e !== it);
      return;
    }
    it.b.rot = it.b.restRot;
    it.b.vrot = 0;
    it.fin = true;
    writeExtra(it);
  }

  function cull() {
    while (extras.length > MAX_EXTRA) {
      const k = extras.findIndex((e) => e.fin && e.b.y - topUnder(field, e.b.x, e.b) > 450);
      if (k < 0) break;
      const [e] = extras.splice(k, 1);
      e!.el.remove();
      items.splice(items.indexOf(e!), 1);
    }
  }

  function drop(x: number) {
    if (env.reduced()) return placeNow(x);
    if (queue.length < MAX_QUEUE) queue.push({ x });
    kick();
  }

  // Input: the picture takes no pointer, so listen on the window and map into the frame. A quick press and release that stay put drops one coin;
  // a press held past HOLD_MS (still put) keeps pouring small handfuls until it is released, moves off, or leaves the page.
  let press: { id: number; x: number; y: number; t: number; ok: boolean; holding: boolean } | null = null;
  let holdTimer = 0;
  let pourTimer = 0;
  let pourX = 0.5;
  const toFrame = (e: PointerEvent) => {
    const m = svg.getScreenCTM();
    if (!m || m.a === 0) return null;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  };
  const inFrame = (e: PointerEvent) => {
    const p = toFrame(e);
    return !!p && p.x >= 0 && p.y >= 0 && p.x <= FRAME_W && p.y <= FRAME_H;
  };
  /** On the jar itself (its body or its neck, outside edges): on the Work index the rest of the page is the close-the-book button. */
  const onJar = (e: PointerEvent) => {
    const p = toFrame(e);
    return !!p && onJarFrame(p.x, p.y);
  };
  /** The Work index's left-page button (WorkSpread): it closes the book, except on the jar, which takes the click for its coins. */
  const isCloseButton = (t: EventTarget | null) => t instanceof Element && !!t.closest(".ws-close");
  const stopHold = () => {
    window.clearTimeout(holdTimer);
    window.clearTimeout(pourTimer);
    holdTimer = pourTimer = 0;
  };
  /** One handful: two to four coins, spread a little around a point that drifts along the mouth like a tipped pour. */
  function handful() {
    pourTimer = 0;
    if (disposed || !press || !press.ok || !env.shown()) return;
    const lo = JAR.neckL;
    const span = JAR.neckR - lo;
    pourX = Math.min(0.8, Math.max(0.2, pourX + rnd(-0.12, 0.12)));
    const n = 2 + Math.floor(Math.random() * 3);
    if (queue.length < 14) for (let k = 0; k < n; k++) drop(lo + span * pourX + rnd(-70, 70));
    pourTimer = window.setTimeout(handful, rnd(180, 250));
  }
  const onDown = (e: PointerEvent) => {
    stopHold();
    press = null;
    if (e.button !== 0 || !e.isPrimary || !env.shown() || arriving) return;
    // A real control (the menu bar, a button on the page) takes its own click; the desk's SVG hit areas under the book do not count.
    const hit = e.target instanceof Element ? e.target.closest("button, a, input, textarea, select, [role='button']") : null;
    if (isCloseButton(e.target)) {
      if (!onJar(e)) return;
    } else if (hit && !(hit instanceof SVGElement)) return;
    if (!inFrame(e)) return;
    const mine = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), ok: true, holding: false };
    press = mine;
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      if (disposed || press !== mine || !mine.ok || arriving) return;
      mine.holding = true;
      pourX = 0.3 + Math.random() * 0.4;
      handful();
    }, HOLD_MS);
  };
  const onMove = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id || !press.ok) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE_PX || !inFrame(e)) {
      press.ok = false;
      stopHold();
      if (press.holding) swallowUntil = performance.now() + 500;
    }
  };
  const onUp = (e: PointerEvent) => {
    const p = press;
    press = null;
    stopHold();
    if (!p || e.pointerId !== p.id) return;
    // A press that began on the jar never closes the book, even if it drifted off before the release.
    if (isCloseButton(e.target)) swallowUntil = performance.now() + 500;
    if (p.holding) {
      swallowUntil = performance.now() + 500;
      return;
    }
    if (!p.ok || performance.now() - p.t > HOLD_MS) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_PX || !env.shown()) return;
    swallowUntil = performance.now() + 500;
    const lo = JAR.neckL;
    drop(lo + (JAR.neckR - lo) * (0.2 + 0.6 * ((spawnSeq++ * 0.618 + Math.random() * 0.3) % 1)));
  };
  const onCancel = () => {
    stopHold();
    press = null;
  };
  // The picture takes no pointer, so the desk's own hit areas behind the book (the résumé sheet) would also hear a click on the page. A click
  // that dropped a coin (or ended a pour) is not theirs.
  let swallowUntil = 0;
  const onClickCapture = (e: MouseEvent) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    if (e.target instanceof SVGElement || isCloseButton(e.target)) {
      e.stopPropagation();
      e.preventDefault();
    }
  };
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onCancel, { passive: true });
  window.addEventListener("blur", onCancel);
  document.documentElement.addEventListener("pointerleave", onCancel);
  window.addEventListener("click", onClickCapture, true);

  /** The page has settled once no page turn is running and the last one ended a moment ago. */
  const whenSettled = (go: () => void) => {
    const t0 = performance.now();
    const check = () => {
      if (disposed) return;
      const now = performance.now();
      if ((!flipState.on && now - flipState.endedAt > SETTLE_WAIT) || now - t0 > 4000) go();
      else rafWait = requestAnimationFrame(check);
    };
    check();
  };

  function reset() {
    window.clearTimeout(startTimer);
    cancelAnimationFrame(rafWait);
    arriving = false;
    clearExtras();
    clearDesign();
    for (const c of coins) c.el.removeAttribute("transform");
    seed();
    changed();
  }

  let stop = () => {};
  seed();
  if (mode === "sheet" || env.reduced()) {
    // Sitting at the drawn rest state; clicks still add coins (placed at once when motion is reduced).
    if (mode === "spread") setBillyCoinsIn(true);
  } else if (mode === "spread") {
    window.clearInterval(resetTimer);
    if (billyCoinsAreIn()) {
      // Back from the case-study page: the coins were already in the jar when the visitor left, so they stay.
    } else {
      hide();
      whenSettled(play);
    }
    stop = () => {
      window.clearInterval(resetTimer);
      resetTimer = window.setInterval(() => {
        if (flipState.on || caseHero.leftSlug === "billy-and-buddy") return;
        window.clearInterval(resetTimer);
        setBillyCoinsIn(false);
      }, 250);
    };
  } else if (lp) {
    // Empty jar from the start, so the page never shows the full jar before its pour (it is put back when the page stops being the top one).
    if (lp.dataset.state !== "top") hide();
    let top = false;
    const onChange = () => {
      const now = lp.dataset.state === "top";
      if (now === top) return;
      top = now;
      if (now) play();
      else {
        reset();
      }
    };
    const mo = new MutationObserver(onChange);
    mo.observe(lp, { attributes: true, attributeFilter: ["data-state"] });
    stop = () => mo.disconnect();
    onChange();
  }

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(wait);
    window.clearTimeout(startTimer);
    cancelAnimationFrame(rafWait);
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("blur", onCancel);
    document.documentElement.removeEventListener("pointerleave", onCancel);
    stopHold();
    window.removeEventListener("click", onClickCapture, true);
    clearExtras();
    clearDesign();
    for (const c of coins) c.el.removeAttribute("transform");
  };
}
