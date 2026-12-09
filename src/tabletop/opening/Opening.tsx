import { useEffect, useRef } from "react";
import { opening, setOpeningState } from "./openingStore.ts";
import { DURATION, landed, markOpeningSeen, stateAt } from "./openingPlan.ts";

/** How long after a visitor's click or key landed the opening the rest of that gesture (its release, its click) is still swallowed. */
const LINGER_MS = 450;
/**
 * The empty desk stays hidden, and the clock waits, for the 3D scene this long at most. A scene that fails (no WebGL, a chunk that will not
 * load) says so through the error boundary (markSceneReady), so this is only for a connection slow enough that the scene is still coming:
 * it is long, because setting things down on a desk whose book and cup are not drawn yet is the one thing to avoid.
 */
const SCENE_WAIT_S = 8;
/**
 * Once the scene is drawn the desk is shown only after this many frames in a row that each took under SMOOTH_DT, so the mats never
 * start moving on the stutter of the scene's own first draws (still capped by SCENE_WAIT_S, so a machine that never gets smooth starts anyway).
 */
const SMOOTH_FRAMES = 6;
const SMOOTH_DT = 0.022;
/** The (still empty) desk is shown this long before the first mat starts to move. */
const REVEAL_S = 0.1;

const GESTURE = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "touchstart", "touchend", "keydown", "keyup"];

const safeStore = (): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

/**
 * The opening's clock ("set down on the desk", openingPlan.ts). Mounted over the whole desk for the first load of "/" in a tab. It runs
 * `stateAt` and publishes the result to the store, which the flat desk and the 3D objects read; it draws nothing itself.
 *
 * It also blocks the desk: a full-window sheet (`data-blocks-scene`, so the 3D objects ignore it too) takes every pointer, and
 * capturing listeners on the window swallow every click, tap and key while it plays. The first press or key does not act: it lands
 * everything at once, and the rest of that gesture is swallowed.
 */
export default function Opening({ onReveal, onGone }: { onReveal: () => void; onGone: () => void }) {
  const cb = useRef({ onReveal, onGone });
  cb.current = { onReveal, onGone };
  const run = useRef({ t: 0, waited: 0, smooth: 0, shown: -1, over: false, lingerUntil: 0 });

  useEffect(() => {
    markOpeningSeen(safeStore());
    const R = run.current;
    let raf = 0;
    let last = performance.now();
    let goneTimer = 0;
    const holdAt = import.meta.env.DEV ? new URLSearchParams(window.location.search).get("openingAt") : null;
    const hold = holdAt !== null && Number.isFinite(Number(holdAt)) ? Number(holdAt) : null;

    /** The end: everything down at its rest pose, the desk live. `forced` is a visitor's click or key. */
    const land = (forced: boolean) => {
      if (R.over) return;
      R.over = true;
      cancelAnimationFrame(raf);
      cb.current.onReveal();
      setOpeningState(landed());
      R.lingerUntil = forced ? performance.now() + LINGER_MS : 0;
      goneTimer = window.setTimeout(() => cb.current.onGone(), forced ? LINGER_MS : 0);
    };

    const tick = (now: number) => {
      const raw = (now - last) / 1000;
      const dt = Math.min(0.1, raw);
      last = now;
      // The desk stays hidden (and empty) while the 3D scene loads. Once the scene is drawn (or it is taken to have failed) the desk is
      // shown, and the clock starts a moment later, so the first thing seen is the mats beginning to move.
      if (R.shown < 0) {
        R.waited += dt;
        R.smooth = opening.sceneReady && raw < SMOOTH_DT ? R.smooth + 1 : 0;
        if (R.smooth >= SMOOTH_FRAMES || R.waited >= SCENE_WAIT_S) {
          R.shown = 0;
          cb.current.onReveal();
        }
      } else if (R.shown < REVEAL_S) R.shown += dt;
      else R.t += dt;
      // Development only: /?openingAt=<seconds> freezes the opening at that moment, so a frame of it can be looked at (and screenshotted).
      if (hold !== null && R.shown >= REVEAL_S) R.t = hold;
      if (R.t >= DURATION && hold === null) return land(false);
      setOpeningState(stateAt(R.t));
      raf = requestAnimationFrame(tick);
    };
    if (!R.over) raf = requestAnimationFrame(tick);

    // While it plays (and for a breath after a visitor ends it) every click, tap and key is swallowed; a press or key also lands it.
    const onGesture = (e: Event) => {
      const swallowing = !R.over || performance.now() < R.lingerUntil;
      if (!swallowing) return;
      if (e instanceof KeyboardEvent) {
        // Browser shortcuts (reload, copy, new tab) and bare modifier keys are not ours.
        if (e.metaKey || e.ctrlKey || e.altKey || ["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) return;
      }
      e.stopImmediatePropagation();
      if (!(e instanceof KeyboardEvent && e.key === "Tab")) e.preventDefault();
      if (!R.over && (e.type === "pointerdown" || e.type === "touchstart" || e.type === "keydown")) land(true);
    };
    for (const n of GESTURE) window.addEventListener(n, onGesture, { capture: true, passive: false });

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(goneTimer);
      for (const n of GESTURE) window.removeEventListener(n, onGesture, { capture: true } as EventListenerOptions);
    };
  }, []);

  // A sheet over the whole desk: nothing under it hears the pointer while the opening plays.
  return <div className="desk-opening-block" data-blocks-scene aria-hidden />;
}
