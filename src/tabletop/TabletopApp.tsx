import { Component, Suspense, lazy, useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type ReactNode } from "react";
import { caseHero } from "./caseHero.ts";
import { DARK_AT, DARK_MS, END_MS, SETTLE_MS_AFTER, backClose, backCloseAge, startBackClose } from "./scene/backClose.ts";
import { bookAt, nextStopOf, prevStopOf, stopOf } from "./deskState.ts";
import { rowOf, useSectionFlip } from "./useSectionFlip.ts";
import PageTurn from "./views/PageTurn.tsx";
import { caseExit } from "./views/caseExit.ts";
import { useNarrow } from "./views/useNarrow.ts";
import { BOOK_SIZE, openPoseFor, readPlace, spreadFrameFor, waitPoseFor } from "./bookPose.ts";
import { DP_PER_UNIT, deskFrame, toDesk, toPx, type Frame } from "./deskSpace.ts";
import { overWaitingBook } from "./waitHit.ts";
import { leanOffset, leansIn } from "./lean.ts";
import { motionAllowed, pointer, trackHolo, trackPointer } from "./pointerState.ts";
import { initialPath, pathToView, reduce, viewToPath, type DeskAction, type DeskView } from "./deskState.ts";
import { VIEWS, loadedView, type ViewProps } from "./views.ts";
import { schedulePreloadSpreads } from "./preloadSpreads.ts";
import FlatDesk from "./flat/FlatDesk.tsx";
import Opening from "./opening/Opening.tsx";
import { openingDue } from "./opening/openingPlan.ts";
import { markSceneReady, primeOpening, whenSceneReady } from "./opening/openingStore.ts";
import DeskChrome, { type NavKey } from "./DeskChrome.tsx";
import EyeCursor from "./EyeCursor.tsx";
import "./tabletop.css";
import "./flip.css";
import CloseX from "./CloseX.tsx";
import { liveSheet } from "./scene/phoneRide.ts";
import { bookGlow } from "./scene/hit.tsx";
import DeskEnvelope from "./letter/DeskEnvelope.tsx";
import StickerLayer from "./letter/StickerLayer.tsx";
import { LETTER_IN_BOOK } from "./letter/placement.ts";

type Action = DeskAction | { type: "set"; view: DeskView };

function step(view: DeskView, a: Action): DeskView {
  return a.type === "set" ? a.view : reduce(view, a);
}

const DeskScene = lazy(() => import("./scene/DeskScene"));

/**
 * A view that renders at once when its module is already in (preloadSpreads loads them all while the desk is idle). React.lazy alone
 * suspends on every view's first render even then, and the Suspense hid the page being left, so the desk flashed through between two
 * pages on a section's first visit (Dvija, 21 Dec). The choice is kept for the life of a mount, so a view never swaps under itself.
 */
function lazyView(k: keyof typeof VIEWS): ComponentType<ViewProps> {
  const Lazy = lazy(VIEWS[k]);
  return function View(props: ViewProps) {
    const [Ready] = useState(() => loadedView(k));
    return Ready ? <Ready {...props} /> : <Lazy {...props} />;
  };
}
const LAZY: Record<keyof typeof VIEWS, ComponentType<ViewProps>> = {
  work: lazyView("work"),
  case: lazyView("case"),
  playground: lazyView("playground"),
  writing: lazyView("writing"),
  about: lazyView("about"),
  resume: lazyView("resume"),
  chat: lazyView("chat"),
  letter: lazyView("letter"),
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
    case "letter":
      return "letter";
    default:
      return null;
  }
}

/** The nav item a desk view belongs to (a case study is under Projects, the old canvas under Play). */
function navKey(v: DeskView): NavKey | null {
  const k = viewKey(v);
  // Writing is the Essay item (Dvija, 18 Dec). The open letter is About (Dvija, 21 Dec).
  return k === "case" ? "work" : k === "letter" ? "about" : k;
}

const SECTION_LINKS: { label: string; href: string; action: DeskAction }[] = [
  { label: "Work", href: "/work", action: { type: "openSection", section: "work" } },
  { label: "Playground", href: "/playground", action: { type: "openSection", section: "playground" } },
  { label: "Writing", href: "/writing", action: { type: "openSection", section: "writing" } },
  { label: "About", href: "/about", action: LETTER_IN_BOOK ? { type: "openSection", section: "about" } : { type: "openLetter" } },
  { label: "Résumé", href: "/resume", action: { type: "openResume" } },
  { label: "Contact", href: "/contact", action: { type: "openChat" } },
];

/** Plain text links to every section: what the desk shows when the 3D scene cannot draw. */
function SectionNav({ dispatch }: { dispatch: (a: DeskAction) => void }) {
  return (
    <nav
      aria-label="Sections"
      style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, display: "flex", flexWrap: "wrap", gap: "8px 24px", padding: "16px 24px", background: "#141414", color: "#E3E4E4" }}
    >
      {SECTION_LINKS.map((l) => (
        <a
          key={l.href}
          href={l.href}
          style={{ color: "#E3E4E4" }}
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
    const stopPointer = trackPointer();
    const stopHolo = trackHolo();
    const stop = () => {
      stopPointer();
      stopHolo();
    };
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
      if (el) {
        const still = Math.abs(cur.x) + Math.abs(cur.y) < 0.02;
        el.style.transform = still ? "" : `translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0)`;
        // The UI (the nav, the theme switch, the crosses) holds still while the desk leans (Dvija, 18 Dec): it is moved back by as much (deskChrome.css).
        el.style.setProperty("--lean-x", still ? "0px" : `${cur.x.toFixed(2)}px`);
        el.style.setProperty("--lean-y", still ? "0px" : `${cur.y.toFixed(2)}px`);
      }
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
  // Once the desk is showing, load every spread, page-turn texture and Playground picture in the browser's idle time (preloadSpreads.ts).
  useEffect(() => {
    if (!revealed) return;
    return schedulePreloadSpreads();
  }, [revealed]);
  const viewRef = useRef(view);
  viewRef.current = view;

  // Keep the address in step with the view. Odd addresses are rewritten to their canonical form.
  // The first run replaces an odd or legacy address with its canonical one, so Back does not stay on the same view.
  // Each pushed entry remembers the address it came from. When the view heads back to exactly that address (Back on a case, closing
  // the book, Esc), the app steps back in history instead of pushing, so the browser's own Back afterwards does not reopen what was
  // just left. The popstate that step fires is ours, so `ownPop` tells the listener below to ignore it.
  const firstPath = useRef(true);
  const ownPop = useRef(false);
  useEffect(() => {
    const path = viewToPath(view);
    const first = firstPath.current;
    firstPath.current = false;
    const here = window.location.pathname;
    if (path === here) return;
    const from = (window.history.state as { from?: string } | null)?.from;
    if (first) window.history.replaceState(null, "", path + window.location.search);
    else if (from === path) {
      ownPop.current = true;
      window.history.back();
    } else window.history.pushState({ from: here }, "", path + window.location.search);
  }, [view]);

  // Turning the page of the open book from one section to the next (and the browser's Back, which is the same thing).
  const flip = useSectionFlip(view, !narrow && !reducedMotion());
  const busyRef = useRef(false);
  busyRef.current = flip.busy;
  // The page peel stays mounted through a turn (it hands over to the leaf), so its key only changes between turns.
  const peelKey = useRef("o");
  if (!flip.busy) peelKey.current = flip.turned ? "t" : "o";

  useEffect(() => {
    // Leaving a case with the browser's Back: the address is already the earlier one, so fade the page out first (as its own Back button does)
    // and only then show the view the address names. A second Back during the fade just changes where it lands.
    const landing: { v: DeskView | null } = { v: null };
    const onPop = () => {
      // Our own step back (see the address effect above): the view is already where the address now points.
      if (ownPop.current) {
        ownPop.current = false;
        return;
      }
      const v = pathToView(window.location.pathname);
      const c = viewToPath(v);
      if (c !== window.location.pathname) window.history.replaceState(window.history.state, "", c);
      landing.v = v;
      if (viewRef.current.kind === "case" && caseExit.leave) caseExit.leave({ scroll: false, then: () => dispatch({ type: "set", view: landing.v ?? v }) });
      else dispatch({ type: "set", view: v });
    };
    // On a phone the open page is a sheet: the keyboard closes the book the way its cross does, the page riding back onto the book first.
    const closeBook = () => {
      if (!backClose.on && liveSheet.close) liveSheet.close();
      else dispatch({ type: "back" });
    };
    const turn = (dir: 1 | -1, closeAtEnd = false) => {
      const v = viewRef.current;
      if (v.kind !== "book" || busyRef.current) return false;
      if (!(dir > 0 ? nextStopOf(stopOf(v)!) : prevStopOf(stopOf(v)!))) {
        // Past the last spread (or before the first) the arrow key closes the book, as the Close key there does (Dvija, 15 Dec).
        if (!closeAtEnd) return false;
        // Past the last spread it closes from the back, as a click on the last page's right side does.
        if (dir > 0) startBackClose(v.section);
        closeBook();
        return true;
      }
      dispatch({ type: dir > 0 ? "nextSection" : "prevSection" });
      return true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Esc leaves a case the way its Back button does: scroll up, fade out, then the book.
        if (viewRef.current.kind === "case" && caseExit.leave) caseExit.leave();
        else if (viewRef.current.kind === "book") closeBook();
        // The letter puts itself away (folds, slides back in, shuts the flap) on its own Esc.
        else if (viewRef.current.kind === "letter") return;
        else dispatch({ type: "back" });
        return;
      }
      if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !typingTarget(e.target)) {
        if (turn(e.key === "ArrowRight" ? 1 : -1, true)) e.preventDefault();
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
      ghost: was.kind === "book" && was.section === "work" && view.kind === "case" && !reducedMotion(),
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

  // Closing from the back (scene/backClose): the desk stays dark through the swing, then fades slowly as the book rolls onto its front.
  const [, bumpDark] = useState(0);
  const bcAge = backClose.on ? backCloseAge() : Infinity;
  const backDark = view.kind === "desk" && bcAge < DARK_AT;
  const backFading = view.kind === "desk" && bcAge < DARK_AT + DARK_MS;
  useEffect(() => {
    if (!backFading) return;
    const t = window.setTimeout(() => bumpDark((n) => n + 1), (backDark ? DARK_AT : DARK_AT + DARK_MS) - bcAge + 10);
    return () => window.clearTimeout(t);
  }, [backDark, backFading, bcAge]);
  const lean = useRef<HTMLDivElement>(null);
  useLean(lean, leansIn(view.kind));
  // The desk's own things (the standby phone, the tinted bar) come back once the cover is down, not as the close starts: the view is the
  // desk from the first frame of the close, while the cover still swings shut (Dvija, 19 Dec: the phone was out before the flap closed).
  const [coverDown, setCoverDown] = useState(true);
  useEffect(() => {
    // The letter on the desk leaves the book shut, so the phone stays (Dvija, 21 Dec).
    if (view.kind !== "desk" && !(view.kind === "letter" && !LETTER_IN_BOOK)) {
      setCoverDown(false);
      return;
    }
    let raf = 0;
    // Closed from the back, it also waits for the book to slide home after the roll.
    const bcFrom = backClose.on ? backClose.t0 + backClose.lead : 0;
    const tick = () => {
      if (bookGlow.open < 0.01 && !backClose.on && (!bcFrom || performance.now() - bcFrom > END_MS + SETTLE_MS_AFTER)) setCoverDown(true);
      else raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [view.kind]);

  // While a page is turning, the HTML shows the section the leaf is still carrying (then the new one), not the view's.
  // The Work spread it shows keeps the open row (on its way in or out), so it never mounts closed and then plays the row open.
  // On a phone or tablet the pages are sheets that slide in themselves (PhoneSheet), so there is no turn to wait for: the new page comes at
  // once. The cross-fade the turn falls back to (useSectionFlip) faded the page out and showed the book's printed new page under it, which
  // the new sheet then slid over (Dvija, 21 Dec).
  const shown: DeskView =
    !narrow && flip.stop && view.kind === "book" ? (flip.stop.section === "work" && rowOf(view) ? bookAt({ section: "work", slug: rowOf(view) }) : bookAt(flip.stop)) : view;
  // Projects have no spreads of their own any more (the Work spread opens them in place), so the open book never draws a project's pages.
  caseHero.spread = "";
  const key = held ? null : viewKey(shown);
  const workKey = key === "work" || cur.ghost;
  const spreadKey = key === "playground" || key === "writing" || key === "about" ? key : null;
  const fullKey = key && key !== "work" && !spreadKey ? key : null;
  const Spread = spreadKey ? LAZY[spreadKey] : null;
  const Work = workKey ? LAZY.work : null;
  const Full = fullKey ? LAZY[fullKey] : null;
  // Where a book brought forward waits on this window: the desk's middle, or on a phone the middle of what is visible.
  const place = readPlace(frame, size.w, size.h);
  // The spread views lie on the open book, READ_SCALE larger than the desk's own scale (smaller on a short window, to clear the nav).
  // On the iPad it is the right page, filling the window (bookPose.ts readPlace).
  const spreadFrame = spreadFrameFor(frame, place);
  // Where the open book's right page is on a phone, for the page sheet to grow out of (phoneSheet.css ps-zoom): the open spread's right
  // page, where the book starts its close-in from (the sheet and the book then grow together: DeskBook PHONE_GLIDE_MS).
  useEffect(() => {
    if (!place.phone) return;
    const open = openPoseFor(place);
    const spine = toPx(frame, open.x, open.y);
    const pw = BOOK_SIZE.w * DP_PER_UNIT * open.scale * frame.scale;
    const ph = BOOK_SIZE.h * DP_PER_UNIT * open.scale * frame.scale;
    const s = pw / Math.max(1, size.w);
    const st = document.documentElement.style;
    st.setProperty("--rp-x", `${spine.x}px`);
    st.setProperty("--rp-y", `${spine.y - ph / 2}px`);
    st.setProperty("--rp-s", `${s}`);
    st.setProperty("--rp-h", `${ph / s}px`);
  }, [place, frame, size.w]);

  return (
    <div className="desk">
      <EyeCursor />
      <div ref={lean} className="desk-lean" data-opening-wait={revealed || Full ? undefined : ""}>
        <FlatDesk frame={frame} view={view} dispatch={dispatch} />
        {LETTER_IN_BOOK ? null : <DeskEnvelope frame={frame} view={view} dispatch={dispatch} shown={revealed} />}
        {/* The dark behind the book stays while it is open too (Dvija, 11 Dec): only the book, not the desk behind it. */}
        <div className="desk-dark" data-on={view.kind === "focus" || view.kind === "book" || backDark || undefined} data-slow={backDark || backFading || undefined} />
        {view.kind === "focus" ? (
          // A book is waiting: a click on the bare desk puts it back (the book, above, takes its own clicks).
          <div
            className="desk-catch"
            onPointerMove={(e) => {
              // Over the waiting book a click opens it, so no close cross there (Dvija, 17 Dec): drop the hook while the pointer is on the cover.
              const p = toDesk(frame, e.clientX, e.clientY);
              const over = overWaitingBook(p.x, p.y, waitPoseFor(place));
              if (over !== e.currentTarget.hasAttribute("data-over-book")) e.currentTarget.toggleAttribute("data-over-book", over);
            }}
            onClick={(e) => {
              // A click on the waiting book or its tabs is the scene's (R3F sees it on the page and opens the book): do nothing here, or the two would cancel out.
              const p = toDesk(frame, e.clientX, e.clientY);
              if (overWaitingBook(p.x, p.y, waitPoseFor(place))) return;
              // Only the cross puts the book back (Dvija, 18 Dec): a click on the bare desk does nothing.
            }}
          />
        ) : null}
        <SceneBoundary dispatch={dispatch}>
          <Suspense fallback={null}>
            <DeskScene frame={frame} view={view} dispatch={dispatch} />
          </Suspense>
        </SceneBoundary>
        {/* The stickers from the open letter, lying on the desk (and on the closed book) where they landed (Dvija, 21 Dec). */}
        <StickerLayer frame={frame} shown={revealed && (view.kind === "desk" || view.kind === "letter")} />
        {Work || Spread ? (
          <div className="tt-views" data-turned={flip.turned || undefined} data-hidden={(!narrow && flip.hidden) || undefined} data-leaf={(!narrow && !reducedMotion()) || undefined} data-busy={flip.busy || undefined} data-ghost={cur.ghost || undefined}>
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
        {view.kind === "book" && !narrow && !held ? <PageTurn key={peelKey.current} stop={stopOf(view)!} frame={spreadFrame} dispatch={dispatch} instant={flip.turned} busy={flip.busy} drag={flip.drag} /> : null}
        {Full ? (
          <Suspense fallback={null}>
            <Full shown dispatch={dispatch} view={view} frame={frame} />
          </Suspense>
        ) : null}
        {/* Over an open book too (Dvija, 11 Dec): its clock, theme switch and menu stay, with a cross at the top left to close it. On
            phones too, over the page sheet (Dvija's phone screens, 18 Dec). */}
        <DeskChrome
          shown={revealed && (view.kind === "desk" || view.kind === "focus" || view.kind === "book")}
          onDesk={revealed && view.kind === "desk" && coverDown}
          phone={revealed && (view.kind === "desk" || (view.kind === "letter" && !LETTER_IN_BOOK)) && coverDown}
          open={view.kind === "book" ? view.section : null}
          active={navKey(view)}
          frame={frame}
          dispatch={dispatch}
          steps={narrow && view.kind === "book" ? { prev: !!prevStopOf(stopOf(view)!), next: !!nextStopOf(stopOf(view)!) } : null}
        />
        {/* A book waiting on the desk: the same way-out cross as an open book (Dvija, 18 Dec), besides a click on the bare desk. */}
        {view.kind === "focus" && revealed ? <CloseX label="Put the book back" glass="clear" onClick={() => dispatch({ type: "back" })} /> : null}
        {gone ? null : <Opening onReveal={() => setRevealed(true)} onGone={() => setGone(true)} />}
      </div>
    </div>
  );
}
