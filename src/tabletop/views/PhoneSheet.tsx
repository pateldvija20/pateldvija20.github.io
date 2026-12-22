import { useEffect, useRef, useState, type ReactNode } from "react";
import "./phoneSheet.css";
import { PHONE_GLIDE_MS, leaveGhost, liveSheet, phoneRide } from "../scene/phoneRide.ts";

/** The book's sections in page order: a sheet that takes over from one of these within a moment slides in from that side. */
const ORDER = ["Work", "Playground", "Writing", "About"];
/** The swipe hint shows each time the book opens on a page until the visitor has turned a page once (by swipe, the arrows or the nav),
 *  then never again on this browser (Dvija, 21 Dec; was once a visit, which was easy to miss). */
const LEARNED_KEY = "tt-turned-page";
const hintDue = () => {
  try {
    return !localStorage.getItem(LEARNED_KEY);
  } catch {
    return true;
  }
};
const learned = () => {
  try {
    localStorage.setItem(LEARNED_KEY, "1");
  } catch {
    /* storage blocked: it shows again next time */
  }
};
let lastGone = -1e9;
let lastAt = -1;
/** The sheet on screen now (its place in ORDER), if any: a new one renders before the old one has gone. */
let liveAt: number | null = null;
/** How a sheet arrives: "open" grows out of the open book's right page; "next" / "prev" slide in as the section changes. */
type Enter = "open" | "next" | "prev";

/**
 * The phone presentation of an open book page: a full-screen sheet that slides up over the desk (350 ms, instant under
 * reduced motion), with a grab handle, a Back control, a body that scrolls on its own and an optional footer bar.
 * `onSwipe(-1 | 1)` is called for a horizontal swipe on the body (right = -1, previous; left = 1, next).
 */
export default function PhoneSheet({
  label,
  onBack,
  backLabel = "Back",
  children,
  footer,
  className,
  onSwipe,
  scrollKey,
  bar,
  onStep,
}: {
  label: string;
  onBack: () => void;
  backLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  onSwipe?: (dir: -1 | 1) => void;
  /** Changing this scrolls the body back to the top (a new page in the same sheet). */
  scrollKey?: string | number;
  /** More controls for the top bar, between the cross and the arrows (the Playground's toggle). */
  bar?: ReactNode;
  /** The section arrows in the top bar: -1 the page before, 1 the page after (the book's own page order). */
  onStep?: (dir: -1 | 1) => void;
}) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  // A project's sheet (not one of the four) counts as a page past the last.
  const at = ORDER.indexOf(label) < 0 ? ORDER.length : ORDER.indexOf(label);
  const [enter] = useState<Enter>(() => {
    const from = liveAt ?? (performance.now() - lastGone < 300 ? lastAt : null);
    return from === null || from === at ? "open" : at > from ? "next" : "prev";
  });
  // A page change slides in only once the new page has been drawn (Dvija, 21 Dec): a heavy page (Play's videos and live thumbnails) can
  // take most of a second for its first frame, and the slide's clock ran meanwhile, so the page popped in with no slide at all.
  const [go, setGo] = useState(enter === "open");
  useEffect(() => {
    if (go) return;
    let b = 0;
    const a = requestAnimationFrame(() => {
      b = requestAnimationFrame(() => setGo(true));
    });
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, [go]);
  useEffect(() => {
    liveAt = at;
    return () => {
      if (liveAt === at) liveAt = null;
      lastGone = performance.now();
      lastAt = at;
    };
  }, [at]);
  // Closing the book: the page fades off the book's right page while the book goes back from the screen to its open spread, then it closes.
  const [leaving, setLeaving] = useState(false);
  const closes = backLabel === "Back";
  const back = () => {
    if (!closes || leaving || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onBack();
    setLeaving(true);
    // The book goes back with the page (DeskBook reads this): from the screen back to its open spread, in step with the page.
    document.documentElement.setAttribute("data-sheet-leave", "");
    window.setTimeout(() => {
      // The page has ridden back onto the book: a copy stays on it while the book closes (the view, and this sheet, end now).
      const el = sheetRef.current;
      if (el && phoneRide.el === el) leaveGhost(el);
      onBack();
    }, PHONE_GLIDE_MS + 20); // once the book is back on its spread (phoneRide.ts PHONE_GLIDE_MS)
  };
  useEffect(() => () => document.documentElement.removeAttribute("data-sheet-leave"), []);
  const backRef = useRef(back);
  backRef.current = back;
  useEffect(() => {
    if (!closes) return;
    const close = () => backRef.current();
    liveSheet.close = close;
    return () => {
      if (liveSheet.close === close) liveSheet.close = null;
    };
  }, [closes]);
  // Sideways swipes turn the page (Dvija, 18 Dec), as the arrows by the nav do.
  const swipe = onSwipe ?? onStep;
  // "Swipe to turn the page": as the book opens on a page, until a page has been turned; it fades in, holds, fades out.
  const [hint] = useState(() => enter === "open" && !!onStep && hintDue());
  // A page arriving from the side means a page was turned: the visitor knows how, so the hint is done.
  useEffect(() => {
    if (enter !== "open") learned();
  }, [enter]);
  return (
    <div
      ref={sheetRef}
      className={className ? `ps-sheet ${className}` : "ps-sheet"}
      data-enter={enter}
      data-go={go || undefined}
      data-leave={leaving || undefined}
      data-blocks-scene
      role="region"
      aria-label={label}
    >
      {/* The top bar on every book page (Dvija, 18 Dec): the cross at the left closes the book (a project's page: back to its section),
          then the page's own controls (Play's toggle). The page arrows sit by the nav, in the theme switch's place (DeskChrome). */}
      {/* Its clicks stay here: the scene under the sheet must never take one for a click on the book. */}
      <div className="ps-bar" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ps-ctl ps-close" aria-label={closes ? "Close the book" : `Back to ${backLabel}`} title={closes ? "Close the book" : `Back to ${backLabel}`} onClick={back}>
          <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="m2 2 10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
        <div className="ps-bar-mid">{bar}</div>
      </div>
      <div
        className="ps-body"
        key={scrollKey}
        onPointerDown={(e) => {
          // Not on a row that scrolls sideways itself (Play's chips): there a sideways drag scrolls it.
          const own = e.target instanceof Element && e.target.closest("[data-own-swipe], .pgx-chips");
          if (swipe && !own) start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s || s.id !== e.pointerId || !swipe) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) swipe(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
      >
        {children}
      </div>
      {footer ? <div className="ps-foot">{footer}</div> : null}
      {hint ? (
        <div className="ps-hint" aria-hidden>
          {/* A small open book: a filled hand swipes across the right page and the page turns over with it (Dvija, 21 Dec). */}
          <span className="ps-hint-book">
            <span className="ps-hint-page ps-hint-left" />
            <span className="ps-hint-page ps-hint-right" />
            <span className="ps-hint-leaf">
              <span className="ps-hint-page ps-hint-front" />
              <span className="ps-hint-page ps-hint-back" />
            </span>
            <svg className="ps-hint-hand" width="30" height="30" viewBox="0 0 24 24">
              <path d="M10.6 3c.9 0 1.6.7 1.6 1.6v4.8c.2-.6.8-1 1.5-1 .9 0 1.6.7 1.6 1.6v.4c.2-.6.8-1 1.5-1 .9 0 1.6.7 1.6 1.6v.5c.3-.4.7-.6 1.2-.6.9 0 1.6.7 1.6 1.6V15c0 3.6-2.9 6.4-6.4 6.4h-1.3c-1.6 0-3-.7-4-1.9l-4.1-5.2c-.5-.7-.4-1.7.3-2.2.7-.5 1.6-.4 2.2.3L9 14.4V4.6c0-.9.7-1.6 1.6-1.6Z" />
            </svg>
          </span>
          Swipe to turn the page
        </div>
      ) : null}
    </div>
  );
}
