import { Component, Suspense, lazy, useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type ReactNode } from "react";
import { caseHero } from "./caseHero.ts";
import { bookAt, nextStopOf, prevStopOf, stopOf } from "./deskState.ts";
import { useSectionFlip } from "./useSectionFlip.ts";
import PageTurn from "./views/PageTurn.tsx";
import { caseExit } from "./views/caseExit.ts";
import { useNarrow } from "./views/useNarrow.ts";
import { readFrame, readPlace, waitPoseFor } from "./bookPose.ts";
import { deskFrame, toDesk, type Frame } from "./deskSpace.ts";
import { overWaitingBook } from "./waitHit.ts";
import { leanOffset, leansIn } from "./lean.ts";
import { motionAllowed, pointer, trackPointer } from "./pointerState.ts";
import { initialPath, pathToView, reduce, viewToPath, type DeskAction, type DeskView } from "./deskState.ts";
import { VIEWS, type ViewProps } from "./views.ts";
import FlatDesk from "./flat/FlatDesk.tsx";
import Opening from "./opening/Opening.tsx";
import { openingDue } from "./opening/openingPlan.ts";
import { markSceneReady, primeOpening, whenSceneReady } from "./opening/openingStore.ts";
import "./tabletop.css";
import "./flip.css";

type Action = DeskAction | { type: "set"; view: DeskView };

function step(view: DeskView, a: Action): DeskView {
  return a.type === "set" ? a.view : reduce(view, a);
}

const DeskScene = lazy(() => import("./scene/DeskScene"));

const LAZY: Record<keyof typeof VIEWS, ComponentType<ViewProps>> = {
  work: lazy(VIEWS.work),
  case: lazy(VIEWS.case),
  playground: lazy(VIEWS.playground),
  about: lazy(VIEWS.about),
  resume: lazy(VIEWS.resume),
  chat: lazy(VIEWS.chat),
};

/** Which HTML view a desk view shows, if any. */
function viewKey(v: DeskView): keyof typeof VIEWS | null {
  switch (v.kind) {
    case "book":
      return v.section === "work" ? "work" : v.section;
    // `focus` (a book waiting to be opened) shows no HTML: just the book.
    case "case":
      return "case";
    case "canvas":
      return "playground";
    case "resume":
      return "resume";
    case "chat":
      return "chat";
    default:
      return null;
  }
}

const SECTION_LINKS: { label: string; href: string; action: DeskAction }[] = [
  { label: "Work", href: "/work", action: { type: "openSection", section: "work" } },
  { label: "Playground", href: "/playground", action: { type: "openSection", section: "playground" } },
  { label: "About", href: "/about", action: { type: "openSection", section: "about" } },
  { label: "Résumé", href: "/resume", action: { type: "openResume" } },
  { label: "Contact", href: "/contact", action: { type: "openChat" } },
];

/** Plain text links to every section: what the desk shows when the 3D scene cannot draw. */
function SectionNav({ dispatch }: { dispatch: (a: DeskAction) => void }) {
  return (
    <nav
      aria-label="Sections"
      style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, display: "flex", flexWrap: "wrap", gap: "8px 24px", padding: "16px 24px", background: "#141414", color: "#E9E4D8" }}
    >
      {SECTION_LINKS.map((l) => (
        <a
          key={l.href}
          href={l.href}
          style={{ color: "#E9E4D8" }}
          onClick={(e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            dispatch(l.action);
          }}
        >
          {l.label}
        </a>
      ))}
    </nav>
  );
}

/** Catches any error from the 3D scene (no WebGL, a broken object) and shows the text links instead; the flat desk stays. */
class SceneBoundary extends Component<{ dispatch: (a: DeskAction) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("Desk scene failed; showing text links.", error);
    // Nothing more is coming from the 3D scene: let the opening (if it is waiting for it) go on with the 2D drawing alone.
    markSceneReady();
  }
  render() {
    return this.state.failed ? <SectionNav dispatch={this.props.dispatch} /> : this.props.children;
  }
}

/** Is the window point over the résumé's sheet or flap (the 2D layer's hit shapes, which still answer while a book waits)? */
function overResume(x: number, y: number): boolean {
  return document.elementsFromPoint(x, y).some((el) => el.closest('[data-hit="resume"]') !== null);
}

function useFrame(): { frame: Frame; size: { w: number; h: number } } {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return useMemo(() => ({ frame: deskFrame(size.w, size.h), size }), [size]);
}

/**
 * One shared lean for the whole desk: the 2D layer, the canvas and the spread views sit inside one container, and it eases a few px
 * toward the pointer (a pure translation, so the canvas keeps exact pointer maths). Off for touch, reduced motion, and the full-page
 * views (the case study, the canvas, the chat, the résumé viewer), which hold still.
 */
function useLean(ref: React.RefObject<HTMLDivElement | null>, on: boolean) {
  const onRef = useRef(on);
  onRef.current = on;
  useEffect(() => {
    const stop = trackPointer();
    let raf = 0;
    let last = performance.now();
    const cur = { x: 0, y: 0 };
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const want = leanOffset(pointer, onRef.current && motionAllowed());
      const k = 1 - Math.exp(-dt * 5);
      cur.x += (want.x - cur.x) * k;
      cur.y += (want.y - cur.y) * k;
      const el = ref.current;
      if (el) el.style.transform = Math.abs(cur.x) + Math.abs(cur.y) < 0.02 ? "" : `translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }, [ref]);
}

/** Is a key event aimed at something the visitor types into (a field, a select, an editable box)? */
function typingTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

/** Is a touch that began on `el` inside something that scrolls sideways itself? Then a horizontal swipe belongs to that, not to the book. */
function inSideScroller(el: EventTarget | null): boolean {
  for (let n = el instanceof Element ? el : null; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Does the opening play on this load? (First load of "/" in this tab, motion allowed; a read only: Opening marks the tab once it starts.)
 * If it does, the desk is emptied at once (primeOpening), so no part is ever drawn at rest before it is set down.
 */
function openingOnLoad(): boolean {
  const due = (() => {
    // Development only: /?openingAt=1.2 plays the opening on every load and holds it at 1.2 s (see Opening.tsx), for checking a moment of it.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("openingAt")) return true;
    try {
      return openingDue(window.location.pathname, reducedMotion(), window.sessionStorage);
    } catch {
      return openingDue(window.location.pathname, reducedMotion(), null);
    }
  })();
  if (due) primeOpening();
  return due;
}

/** How long the Work index is held back, and its ghost kept, around a case study. */
const HOLD_MS = 650;
const GHOST_MS = 240;
/** The desk stays hidden for the 3D scene this long at most (the same bound the opening uses). */
const SCENE_WAIT_MS = 8000;

type Trans = { view: DeskView; holdUntil: number; ghost: boolean };

export default function TabletopApp() {
  const [view, dispatch] = useReducer(step, undefined, () => pathToView(initialPath(window.location.pathname)));
  const { frame, size } = useFrame();
  const narrow = useNarrow();
  // The opening: the desk starts empty and its parts are set down one after another (opening/).
  const [due] = useState(openingOnLoad);
  const [gone, setGone] = useState(!due);
  // Until the 3D scene is drawn the whole desk is hidden (a half-drawn desk is never seen), on every load; then it fades in all at once.
  // With the opening that is Opening.onReveal; without it (a reload, a deep link) it is the scene's own ready signal, or the same 8 s fallback.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (due) return;
    const stop = whenSceneReady(() => setRevealed(true));
    const fallback = window.setTimeout(() => setRevealed(true), SCENE_WAIT_MS);
    return () => {
      stop();
      window.clearTimeout(fallback);
    };
  }, [due]);
  const viewRef = useRef(view);
  viewRef.current = view;

  // Keep the address in step with the view. Odd addresses are rewritten to their canonical form.
  // The first run replaces an odd or legacy address with its canonical one, so Back does not stay on the same view.
  const firstPath = useRef(true);
  useEffect(() => {
    const path = viewToPath(view);
    const first = firstPath.current;
    firstPath.current = false;
    if (path === window.location.pathname) return;
    if (first) window.history.replaceState(null, "", path + window.location.search);
    else window.history.pushState(null, "", path + window.location.search);
  }, [view]);

  // Turning the page of the open book from one section to the next (and the browser's Back, which is the same thing).
  const flip = useSectionFlip(view, !narrow && !reducedMotion());
  const busyRef = useRef(false);
  busyRef.current = flip.busy;

  useEffect(() => {
    // Leaving a case with the browser's Back: the address is already the earlier one, so fade the page out first (as its own Back button does)
    // and only then show the view the address names. A second Back during the fade just changes where it lands.
    const landing: { v: DeskView | null } = { v: null };
    const onPop = () => {
      const v = pathToView(window.location.pathname);
      const c = viewToPath(v);
      if (c !== window.location.pathname) window.history.replaceState(null, "", c);
      landing.v = v;
      if (viewRef.current.kind === "case" && caseExit.leave) caseExit.leave({ scroll: false, then: () => dispatch({ type: "set", view: landing.v ?? v }) });
      else dispatch({ type: "set", view: v });
    };
    const turn = (dir: 1 | -1) => {
      const v = viewRef.current;
      if (v.kind !== "book" || busyRef.current) return false;
      if (!(dir > 0 ? nextStopOf(stopOf(v)!) : prevStopOf(stopOf(v)!))) return false;
      dispatch({ type: dir > 0 ? "nextSection" : "prevSection" });
      return true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Esc leaves a case the way its Back button does: scroll up, fade out, then the book.
        if (viewRef.current.kind === "case" && caseExit.leave) caseExit.leave();
        else dispatch({ type: "back" });
        return;
      }
      if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !typingTarget(e.target)) {
        if (turn(e.key === "ArrowRight" ? 1 : -1)) e.preventDefault();
      }
    };
    // A horizontal swipe turns the page: left to go on, right to go back.
    let t0: { x: number; y: number; at: number } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      t0 = e.touches.length === 1 && viewRef.current.kind === "book" && !typingTarget(e.target) && !inSideScroller(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: performance.now() } : null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const s = t0;
      t0 = null;
      const t = e.changedTouches[0];
      if (!s || !t) return;
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) > 56 && Math.abs(dy) < Math.abs(dx) * 0.55 && performance.now() - s.at < 800) turn(dx < 0 ? 1 : -1);
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, []);

  // Around a case study, derived as the view changes (not in an effect, so a view never mounts for a frame it should not have):
  //  - leaving it, the book flies back out of the hero: hold the spread view back until it has landed;
  //  - entering it from the Work book, the index stays a moment as a ghost fading out over the case's hero pages, so it never snaps to blank.
  const [trans, setTrans] = useState<Trans>({ view, holdUntil: 0, ghost: false });
  let cur = trans;
  if (trans.view !== view) {
    const was = trans.view;
    cur = {
      view,
      holdUntil: was.kind === "case" && view.kind === "book" ? performance.now() + HOLD_MS : view.kind === "book" ? trans.holdUntil : 0,
      ghost: was.kind === "book" && was.section === "work" && !was.slug && view.kind === "case" && !reducedMotion(),
    };
    setTrans(cur);
  }
  useEffect(() => {
    if (!trans.ghost && trans.holdUntil <= 0) return;
    const wait = Math.max(0, trans.holdUntil - performance.now()) + 10;
    const t = window.setTimeout(() => setTrans((s) => (s.view === trans.view ? { ...s, holdUntil: 0, ghost: false } : s)), trans.ghost ? Math.max(GHOST_MS, wait) : wait);
    return () => window.clearTimeout(t);
  }, [trans.view, trans.ghost, trans.holdUntil]);
  const held = cur.holdUntil > 0 && view.kind === "book" && cur.holdUntil > performance.now();
  // The case's hero pages on the open book stay until the index is back.
  caseHero.held = held;

  const lean = useRef<HTMLDivElement>(null);
  useLean(lean, leansIn(view.kind));

  // While a page is turning, the HTML shows the section the leaf is still carrying (then the new one), not the view's.
  const shown: DeskView = flip.stop && view.kind === "book" ? bookAt(flip.stop) : view;
  // The open book's own pages draw the project's hero and text while its spread shows (and swap with the page turn, not before).
  caseHero.spread = shown.kind === "book" && shown.slug ? shown.slug : "";
  const key = held ? null : viewKey(shown);
  const workKey = key === "work" || cur.ghost;
  const spreadKey = key === "playground" || key === "about" ? key : null;
  const fullKey = key && key !== "work" && !spreadKey ? key : null;
  const Spread = spreadKey ? LAZY[spreadKey] : null;
  const Work = workKey ? LAZY.work : null;
  const Full = fullKey ? LAZY[fullKey] : null;
  // The spread views lie on the open book, which is READ_SCALE larger than the desk's own scale.
  const spreadFrame = readFrame(frame);
  // Where a book brought forward waits on this window: the desk's middle, or on a phone the middle of what is visible.
  const place = readPlace(frame, size.w, size.h);

  return (
    <div className="desk">
      <div ref={lean} className="desk-lean" data-opening-wait={revealed || Full ? undefined : ""}>
        <FlatDesk frame={frame} view={view} dispatch={dispatch} />
        {view.kind === "focus" ? (
          // A book is waiting: a click on the bare desk puts it back (the book, above, takes its own clicks).
          <div
            className="desk-catch"
            onPointerMove={(e) => {
              // The catch lies over the 2D desk, so it shows the pointer over the résumé itself (the book and tabs set theirs from the scene).
              e.currentTarget.style.cursor = overResume(e.clientX, e.clientY) ? "pointer" : "";
            }}
            onClick={(e) => {
              // A click on the waiting book or its tabs is the scene's (R3F sees it on the page and opens the book): do nothing here, or the two would cancel out.
              const p = toDesk(frame, e.clientX, e.clientY);
              if (overWaitingBook(p.x, p.y, waitPoseFor(place))) return;
              dispatch(overResume(e.clientX, e.clientY) ? { type: "openResume" } : { type: "back" });
            }}
          />
        ) : null}
        <SceneBoundary dispatch={dispatch}>
          <Suspense fallback={null}>
            <DeskScene frame={frame} view={view} dispatch={dispatch} />
          </Suspense>
        </SceneBoundary>
        {Work || Spread ? (
          <div className="tt-views" data-turned={flip.turned || undefined} data-hidden={flip.hidden || undefined} data-leaf={(!narrow && !reducedMotion()) || undefined} data-busy={flip.busy || undefined} data-ghost={cur.ghost || undefined}>
            {Work ? (
              <Suspense fallback={null}>
                <Work shown dispatch={dispatch} view={shown} frame={spreadFrame} />
              </Suspense>
            ) : null}
            {Spread ? (
              <Suspense fallback={null}>
                <Spread shown dispatch={dispatch} view={view} frame={spreadFrame} />
              </Suspense>
            ) : null}
          </div>
        ) : null}
        {view.kind === "book" && !narrow && !held && !flip.busy ? <PageTurn key={flip.turned ? "t" : "o"} stop={stopOf(view)!} frame={spreadFrame} dispatch={dispatch} instant={flip.turned} /> : null}
        {Full ? (
          <Suspense fallback={null}>
            <Full shown dispatch={dispatch} view={view} frame={frame} />
          </Suspense>
        ) : null}
        {gone ? null : <Opening onReveal={() => setRevealed(true)} onGone={() => setGone(true)} />}
      </div>
    </div>
  );
}
