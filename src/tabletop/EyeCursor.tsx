import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import HandCursorArt from "./cursor/HandCursorArt";
import "./EyeCursor.css";

/**
 * The site's pointer: two googly eyes (Figma 206:44985) that follow the cursor. Pupils look where the pointer is going (spring,
 * clamped inside the eye) and settle low-right when it rests; over a link or button the eyes swap for a cartoon hand (pointing finger at the pointer) that presses with a small burst on click.
 * They blink now and then and on a click, and squint while something is grabbed. One rAF loop, refs only, transform/opacity only.
 * The native cursor is hidden by `html[data-eyes]` (index.css), which is set only while this is running (a mouse, not a touch screen).
 * Where a click puts the book down (`[data-cursor-close]`, or `html[data-close-cursor]` that PageTurn sets over the book's outer pages),
 * eyes and hand give way to a cross in a circle (Dvija, 16 Dec).
 */
const CLOSE = "[data-cursor-close]:not([data-hot]):not([data-over-book])";
const INTERACTIVE = "a[href], button, [role='button'], [role='link'], [role='tab'], [role='menuitem'], summary, label[for], select, input, textarea, [data-cursor-frame]";
const TEXT_FIELD = "textarea, [contenteditable=''], [contenteditable='true'], input:not([type]), input[type='text'], input[type='search'], input[type='email'], input[type='url'], input[type='tel'], input[type='password'], input[type='number']";
// 16px eyes (smaller: Dvija, 14 Dec; were 21); keep in step with EyeCursor.css.
const EYE = 16;
const PUPIL = 7.2;
const REST = { x: 1.2, y: 1.8 };
const MAX_R = (EYE - PUPIL) / 2 - 0.9;

export default function EyeCursor() {
  const root = useRef<HTMLDivElement>(null);
  const pupilL = useRef<HTMLDivElement>(null);
  const pupilR = useRef<HTMLDivElement>(null);
  const eyeL = useRef<HTMLDivElement>(null);
  const eyeR = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof window === "undefined") return;
    const touchMq = window.matchMedia("(hover: none), (pointer: coarse)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    let raf = 0;
    let running = false;
    let cleanup: (() => void) | null = null;

    const start = () => {
      if (running) return;
      running = true;
      html.setAttribute("data-eyes", "");
      let reduced = motionMq.matches;
      // pointer, previous sample, smoothed velocity (px/s)
      let px = 0, py = 0, lx = 0, ly = 0, vx = 0, vy = 0;
      let seen = false, inside = true, overText = false;
      let target: Element | null = null;
      let tcx = 0, tcy = 0, hover = false, squint = false;
      let overClose = false, closing = false;
      // pupil spring state
      let ox = REST.x, oy = REST.y, ovx = 0, ovy = 0;
      let lastT = performance.now();
      let blinkAt = lastT + 2500 + Math.random() * 3500, blinkStart = -1, again = false;
      let lastTx = NaN, lastTy = NaN, lastOx = NaN, lastOy = NaN, lastLid = NaN, lastSq = NaN;

      const scheduleBlink = (now: number) => {
        blinkAt = now + 2500 + Math.random() * 3500 * (reduced ? 1.6 : 1);
      };
      const blink = (now: number, dbl: boolean) => {
        if (blinkStart >= 0 && now - blinkStart < 140) return;
        blinkStart = now;
        again = dbl && !reduced;
      };
      const syncTarget = (t: Element | null) => {
        const hit = t && t instanceof Element ? t.closest(INTERACTIVE) : null;
        // Over a text field, or an element that draws its own cursor label (data-cursor-hide), the eyes step aside.
        // Not while something is being dragged (a Playground sticker, QA 15 Dec): the pointer would vanish mid-drag over a picture.
        const dragging = document.documentElement.hasAttribute("data-dragging");
        overText = !dragging && !!(t && t instanceof Element && (t.closest(TEXT_FIELD) || t.closest("[data-cursor-hide]")));
        overClose = !!(t && t instanceof Element && t.closest(CLOSE) && !t.closest("[data-cursor-keep]"));
        if (hit !== target) {
          target = hit;
          if (hit) {
            const r = hit.getBoundingClientRect();
            tcx = r.left + r.width / 2;
            tcy = r.top + r.height / 2;
          }
        }
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        px = e.clientX;
        py = e.clientY;
        if (!seen) {
          seen = true;
          lx = px;
          ly = py;
        }
        inside = true;
        syncTarget(e.target as Element | null);
      };
      const onDown = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        if (closing) {
          el.setAttribute("data-press", "");
        } else if (hover && !squint) {
          // Over something clickable: the hand presses (frame swap, squash, burst at the fingertip).
          el.setAttribute("data-press", "");
          if (!reduced) {
            el.removeAttribute("data-burst");
            void el.offsetWidth; // restart the burst animation
            el.setAttribute("data-burst", "");
          }
        } else blink(performance.now(), false);
      };
      const onUp = () => {
        el.removeAttribute("data-press");
      };
      const onBurstEnd = () => {
        el.removeAttribute("data-burst");
      };
      const onLeave = () => {
        inside = false;
      };
      const onOut = (e: MouseEvent) => {
        if (!e.relatedTarget) inside = false;
      };
      const onEnter = () => {
        inside = true;
      };
      const onMotion = () => {
        reduced = motionMq.matches;
      };

      let lastBody = "";
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
        lastT = now;

        // What the scene asked the native cursor to be (hit.tsx sets body.style.cursor): a pointer scales up, a grab squints.
        const bc = document.body.style.cursor;
        if (bc !== lastBody) lastBody = bc;
        const sceneHover = bc === "pointer";
        squint = bc === "grab" || bc === "grabbing";
        const wantClose = !overText && (overClose || html.hasAttribute("data-close-cursor"));
        if (wantClose !== closing) {
          closing = wantClose;
          el.toggleAttribute("data-close", closing);
          if (!closing) el.removeAttribute("data-press");
        }
        const wantHover = !closing && ((!!target && !overText) || sceneHover);
        if (wantHover !== hover) {
          hover = wantHover;
          el.toggleAttribute("data-hover", hover);
          if (!hover) el.removeAttribute("data-press");
        }
        const show = seen && inside && !overText;
        el.toggleAttribute("data-on", show);

        // Velocity, smoothed.
        const k = 1 - Math.exp(-dt * 14);
        vx += ((px - lx) / dt - vx) * k;
        vy += ((py - ly) / dt - vy) * k;
        lx = px;
        ly = py;
        const speed = Math.hypot(vx, vy);

        // Where the pupils want to be: along the motion, else toward the hovered item, else resting low-right.
        let tx = REST.x, ty = REST.y;
        if (speed > 40) {
          const m = Math.min(1, speed / 900);
          tx = (vx / speed) * m * MAX_R + REST.x * (1 - m);
          ty = (vy / speed) * m * MAX_R + REST.y * (1 - m);
        } else if (target && !overText) {
          const dx = tcx - px, dy = tcy - py;
          const d = Math.hypot(dx, dy);
          if (d > 2) {
            const m = Math.min(1, d / 80);
            tx = (dx / d) * m * MAX_R;
            ty = (dy / d) * m * MAX_R;
          }
        }
        const rr = Math.hypot(tx, ty);
        if (rr > MAX_R) {
          tx = (tx / rr) * MAX_R;
          ty = (ty / rr) * MAX_R;
        }

        // Spring (a little wobble), or critically damped when motion is reduced.
        const K = reduced ? 120 : 220;
        const C = reduced ? 2 * Math.sqrt(K) : 16;
        ovx += (K * (tx - ox) - C * ovx) * dt;
        ovy += (K * (ty - oy) - C * ovy) * dt;
        ox += ovx * dt;
        oy += ovy * dt;
        // Keep the pupil inside the eye, always.
        const pr = Math.hypot(ox, oy);
        if (pr > MAX_R) {
          ox = (ox / pr) * MAX_R;
          oy = (oy / pr) * MAX_R;
        }

        // Blink: scaleY 1 -> 0.08 -> 1 over 140ms; sometimes twice.
        if (blinkStart < 0 && now >= blinkAt) {
          blink(now, Math.random() < 0.18);
          scheduleBlink(now);
        }
        let lid = 1;
        if (blinkStart >= 0) {
          const t = (now - blinkStart) / 140;
          if (t >= 1) {
            blinkStart = -1;
            if (again) {
              again = false;
              blinkStart = now + 60; // a short gap, then the second one
            }
          } else if (t >= 0) {
            lid = 1 - 0.92 * Math.sin(Math.PI * t);
          }
        }
        const sq = squint ? 0.62 : 1;

        const tX = Math.round(px * 10) / 10, tY = Math.round(py * 10) / 10;
        if (tX !== lastTx || tY !== lastTy) {
          el.style.transform = `translate3d(${tX}px,${tY}px,0)`;
          lastTx = tX;
          lastTy = tY;
        }
        const oX = Math.round(ox * 20) / 20, oY = Math.round(oy * 20) / 20;
        if (oX !== lastOx || oY !== lastOy) {
          const s = `translate3d(${oX}px,${oY}px,0)`;
          if (pupilL.current) pupilL.current.style.transform = s;
          if (pupilR.current) pupilR.current.style.transform = s;
          lastOx = oX;
          lastOy = oY;
        }
        const lidR = Math.round(lid * 100) / 100;
        if (lidR !== lastLid || sq !== lastSq) {
          const s = `scaleY(${lidR * sq})`;
          if (eyeL.current) eyeL.current.style.transform = s;
          if (eyeR.current) eyeR.current.style.transform = s;
          lastLid = lidR;
          lastSq = sq;
        }
      };

      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
      el.addEventListener("animationend", onBurstEnd);
      html.addEventListener("pointerleave", onLeave);
      document.addEventListener("mouseout", onOut);
      document.addEventListener("mouseenter", onEnter);
      window.addEventListener("blur", onLeave);
      motionMq.addEventListener("change", onMotion);
      raf = requestAnimationFrame(frame);
      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        el.removeEventListener("animationend", onBurstEnd);
        el.removeAttribute("data-press");
        el.removeAttribute("data-burst");
        html.removeEventListener("pointerleave", onLeave);
        document.removeEventListener("mouseout", onOut);
        document.removeEventListener("mouseenter", onEnter);
        window.removeEventListener("blur", onLeave);
        motionMq.removeEventListener("change", onMotion);
        html.removeAttribute("data-eyes");
        el.removeAttribute("data-on");
        running = false;
        cleanup = null;
      };
    };

    const sync = () => {
      if (touchMq.matches) cleanup?.();
      else start();
    };
    sync();
    touchMq.addEventListener("change", sync);
    return () => {
      touchMq.removeEventListener("change", sync);
      cleanup?.();
    };
  }, []);

  // Drawn on body, not inside the desk, so it stays above sheets that are themselves portals on body (the Playground project sheet).
  return createPortal(
    <div ref={root} className="eye-cursor" aria-hidden="true">
      <div className="eye-cursor-scale">
        <div ref={eyeL} className="eye-cursor-eye">
          <div ref={pupilL} className="eye-cursor-pupil" />
        </div>
        <div ref={eyeR} className="eye-cursor-eye">
          <div ref={pupilR} className="eye-cursor-pupil" />
        </div>
      </div>
      <div className="eye-cursor-hand">
        <HandCursorArt />
      </div>
      <div className="eye-cursor-close">
        {/* The close button's own cross (CloseX.tsx), in its hovered pill (Dvija, 18 Dec: "the look should be the same"). */}
        <svg width="8" height="8" viewBox="0 0 14 14" fill="none">
          <path d="m2 2 10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </div>
    </div>,
    document.body,
  );
}
