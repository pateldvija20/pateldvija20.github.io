import { useEffect, useRef, useState, type ReactNode } from "react";
import "./phoneSheet.css";
import { PHONE_GLIDE_MS, leaveGhost, liveSheet, phoneRide } from "../scene/phoneRide.ts";

/** The book's sections in page order: a sheet that takes over from one of these within a moment slides in from that side. */
const ORDER = ["Work", "Playground", "Writing", "About"];
/** The swipe hint shows once a visit (Dvija, 18 Dec): the first time the book opens on a page. */
const HINT_KEY = "tt-swipe-hint";
const hintDue = () => {
  try {
    return !sessionStorage.getItem(HINT_KEY);
  } catch {
    return false;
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
  // "Swipe to turn the page": once a visit, as the book first opens on a page; it fades in, holds, fades out.
  const [hint] = useState(() => enter === "open" && !!onStep && hintDue());
  useEffect(() => {
    if (!hint) return;
    try {
      sessionStorage.setItem(HINT_KEY, "1");
    } catch {
      /* private mode: it may show again */
    }
  }, [hint]);
  return (
    <div
      ref={sheetRef}
      className={className ? `ps-sheet ${className}` : "ps-sheet"}
      data-enter={enter}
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
          <span className="ps-hint-track">
            <span className="ps-hint-dot" />
          </span>
          Swipe to turn the page
        </div>
      ) : null}
    </div>
  );
}
