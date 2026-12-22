import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { toPx } from "../deskSpace.ts";
import { RISE_MS, resumeRisen } from "../flat/resumeSheet.ts";
import { MAX_ZOOM, MIN_ZOOM, clampZoom, stepZoom, wheelFactor } from "../zoom.ts";
import type { ViewProps } from "../views.ts";
import type { DeskAction } from "../deskState.ts";
import { track } from "../../analytics.ts";
import { NAV, ThemeIcon, useTheme } from "../DeskChrome.tsx";
import "./resumeViewer.css";
import CloseX from "../CloseX.tsx";

const PDF = "/Dvija_Patel_Resume.pdf";
const PAGE_ASPECT = 612 / 792; // US Letter; the image's own size takes over once loaded
const GROW_MS = 500;
/** Where the page opens: wide enough to read without zooming (like a PDF viewer at page width), capped so lines stay short. */
const READ_W = 860;
const BAR_H = 84;
/** 1x fits the page in the window (width and height), so 0.5x..4x is relative to "fit". The controls float over the bottom, so the page leaves room for them. */
const fitWidth = (vw: number, vh: number) => Math.max(160, Math.min(vw - (vw <= 520 ? 24 : 48), (vh - BAR_H - 40) * PAGE_ASPECT, 980));
/** The zoom it opens at, and the % button goes back to: the page at a readable width, never smaller than fit. */
const readZoom = (vw: number, vh: number) => clampZoom(Math.max(1, Math.min(vw - (vw <= 520 ? 24 : 48), READ_W) / fitWidth(vw, vh)));

/** Prints the PDF itself (not the viewer) from a hidden frame; if the browser will not print a framed PDF, opens it to print there. */
function printPdf() {
  document.getElementById("rv-print-frame")?.remove();
  const f = document.createElement("iframe");
  f.id = "rv-print-frame";
  f.src = PDF;
  f.setAttribute("aria-hidden", "true");
  f.tabIndex = -1;
  f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
  f.onload = () => {
    try {
      f.contentWindow?.focus();
      f.contentWindow?.print();
    } catch {
      window.open(PDF, "_blank", "noopener");
    }
  };
  document.body.appendChild(f);
}

const Icon = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const MENU = "M4 7h16M4 12h16M4 17h16";
const MINUS = "M5 12h14";
const PLUS = "M12 5v14M5 12h14";
const DOWNLOAD = "M12 4v11M7 10.5l5 5 5-5M5 19.5h14";
const PRINT = "M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the risen sheet is in window px, as a transform that puts the first page (at its own rect `r`) exactly on top of it. */
function sheetTransform(frame: ViewProps["frame"], r: DOMRect): string {
  const risen = resumeRisen(frame);
  const c = toPx(frame, risen.x, risen.y);
  const s = (risen.w * frame.scale) / r.width;
  return `translate(${c.x - (r.left + r.width / 2)}px, ${c.y - (r.top + r.height / 2)}px) rotate(${risen.rot}deg) scale(${s})`;
}

/** How many pages there are: written by scripts/rasterise-resume.mjs. */
function usePageCount(): number {
  // 1 to start: page 1 is the sheet already drawn on the desk (cached), so it shows at once and the rest join when the count arrives.
  const [n, setN] = useState(1);
  useEffect(() => {
    let live = true;
    fetch("/assets/resume/pages.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { count?: unknown }) => {
        if (live) setN(Number.isInteger(j.count) && (j.count as number) > 0 ? (j.count as number) : 1);
      })
      .catch(() => live && setN(1));
    return () => {
      live = false;
    };
  }, []);
  return n;
}

export default function ResumeViewer({ dispatch, frame }: ViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(() => readZoom(window.innerWidth, window.innerHeight));
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);
  const pages = usePageCount();
  const closing = useRef(false);
  // The sheet on the desk comes up first (FlatDesk, RISE_MS); the viewer only shows, and grows out of the risen sheet, once it has.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (reduced()) {
      setReady(true);
      return;
    }
    const t = window.setTimeout(() => setReady(true), RISE_MS);
    return () => window.clearTimeout(t);
  }, []);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  useEffect(() => {
    const on = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
    };
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  const fitW = fitWidth(vw, vh);
  const pageW = fitW * zoom;
  const homeZoom = readZoom(vw, vh);

  // --- grow out of the sheet, and back -------------------------------------------------
  // The risen sheet already is the résumé, so it is not loaded or faded in again (Dvija, 11 Dec): the first page moves from the
  // sheet to its place at full opacity, and only the viewer's own UI (backdrop, bar, any later pages) fades in around it.
  const firstPage = useRef<HTMLImageElement>(null);
  const motion = (forward: boolean, ms: number, easing: string): Animation[] => {
    const el = root.current;
    const pg = firstPage.current;
    if (!el || !pg) return [];
    const at = sheetTransform(frameRef.current, pg.getBoundingClientRect());
    const bg = getComputedStyle(el).backgroundColor;
    const ui = [...el.querySelectorAll<HTMLElement>(".rv-dock, .rv-page:not(:first-child)")];
    const kf = <T,>(a: T, b: T) => (forward ? [a, b] : [b, a]);
    const opts: KeyframeAnimationOptions = { duration: ms, easing, fill: forward ? "none" : "forwards" };
    return [
      el.animate({ backgroundColor: kf("transparent", bg) }, opts),
      pg.animate({ transform: kf(at, "none") }, opts),
      ...ui.map((u) => u.animate({ opacity: kf(0, 1) }, opts)),
    ];
  };
  useLayoutEffect(() => {
    if (!ready || reduced()) return;
    const anims = motion(true, GROW_MS, "cubic-bezier(0.22, 1, 0.36, 1)");
    return () => anims.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (reduced()) {
      dispatch({ type: "back" });
      return;
    }
    const anims = motion(false, 300, "cubic-bezier(0.4, 0, 1, 1)");
    if (!anims.length) {
      dispatch({ type: "back" });
      return;
    }
    let done = false;
    const back = () => {
      if (done) return;
      done = true;
      dispatch({ type: "back" });
    };
    anims[0].onfinish = back;
    anims[0].oncancel = back;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // --- focus: in on open, back to the sheet on close ------------------------------------
  useEffect(() => {
    const sheet = () => document.querySelector<HTMLElement>('[data-hit="resume"]');
    if (ready) scroller.current?.focus({ preventScroll: true });
    return () => {
      if (ready) sheet()?.focus({ preventScroll: true });
    };
  }, [ready]);

  // --- zoom, anchored on a point so it stays under the finger / cursor -------------------
  const pending = useRef<{ fx: number; fy: number; px: number; py: number } | null>(null);
  const zoomTo = useCallback((next: number, clientX?: number, clientY?: number) => {
    const sc = scroller.current;
    const z = clampZoom(next);
    if (!sc || z === zoomRef.current) return;
    const r = sc.getBoundingClientRect();
    const ax = (clientX ?? r.left + r.width / 2) - r.left;
    const ay = (clientY ?? r.top + r.height / 2) - r.top;
    // The content point under the anchor, as a fraction of the scrollable size, before the change.
    pending.current = {
      fx: (sc.scrollLeft + ax) / sc.scrollWidth,
      fy: (sc.scrollTop + ay) / sc.scrollHeight,
      px: ax,
      py: ay,
    };
    zoomRef.current = z;
    setZoom(z);
  }, []);
  useLayoutEffect(() => {
    const sc = scroller.current;
    const p = pending.current;
    if (!sc || !p) return;
    pending.current = null;
    sc.scrollLeft = p.fx * sc.scrollWidth - p.px;
    sc.scrollTop = p.fy * sc.scrollHeight - p.py;
  }, [zoom]);

  // Ctrl/cmd + wheel and trackpad pinch (which arrives as ctrl + wheel) zoom; a plain wheel scrolls. Needs a non-passive listener.
  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomTo(zoomRef.current * wheelFactor(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY), e.clientX, e.clientY);
    };
    sc.addEventListener("wheel", onWheel, { passive: false });
    return () => sc.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  // --- pointers: one mouse finger drags to pan; two fingers pinch ---------------------------
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ d: number; z: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const dist = () => {
    const [a, b] = [...ptrs.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  // A press on the backdrop (outside every page) that does not move is a click that closes, like the desk round a waiting book.
  const backdropPress = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    backdropPress.current =
      ptrs.current.size === 1 && e.button === 0 && e.target instanceof Element && !e.target.closest(".rv-page") ? { x: e.clientX, y: e.clientY } : null;
    if (ptrs.current.size === 2) gesture.current = { d: dist() || 1, z: zoomRef.current };
    else if (e.pointerType === "mouse" && e.button === 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setGrabbing(true);
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const sc = scroller.current;
    if (ptrs.current.size === 2 && gesture.current) {
      const [a, b] = [...ptrs.current.values()];
      zoomTo(gesture.current.z * (dist() / gesture.current.d), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (grabbing && sc) {
      sc.scrollLeft -= e.clientX - prev.x;
      sc.scrollTop -= e.clientY - prev.y;
    }
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    backdropPress.current = null;
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) gesture.current = null;
    setGrabbing(false);
  };

  // --- keys: + - 0, Esc, and the focus trap -------------------------------------------------
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation(); // the desk's own Esc handler on window would send a second "back"
      e.nativeEvent.stopImmediatePropagation();
      if (menu) setMenu(false);
      else close();
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomTo(stepZoom(zoomRef.current, 1));
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomTo(stepZoom(zoomRef.current, -1));
    } else if (e.key === "0") {
      e.preventDefault();
      zoomTo(homeZoom);
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p") {
      e.preventDefault(); // print the résumé, not the viewer
      print();
    } else if (e.key === "Tab") {
      const items = [...(root.current?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), [tabindex='0']") ?? [])];
      if (!items.length) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : i === items.length - 1 ? 0 : i + 1;
      e.preventDefault();
      items[next].focus();
    }
  };

  // A click or focus that lands outside the dialog (the SVG sheet behind) is pulled back in.
  useEffect(() => {
    if (!ready) return;
    const onFocusIn = (e: FocusEvent) => {
      if (root.current && e.target instanceof Node && !root.current.contains(e.target)) scroller.current?.focus({ preventScroll: true });
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [ready]);

  const pct = Math.round(zoom * 100);
  const [theme, toggleTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  // The menu opens on hover (a click or tap still toggles it); it waits a moment before closing, so the pointer can cross the gap.
  const menuTimer = useRef(0);
  const openMenu = () => {
    window.clearTimeout(menuTimer.current);
    setMenu(true);
  };
  const leaveMenu = () => {
    window.clearTimeout(menuTimer.current);
    menuTimer.current = window.setTimeout(() => setMenu(false), 180);
  };
  useEffect(() => () => window.clearTimeout(menuTimer.current), []);

  // The bar's hover pill slides between buttons, as the desk nav's does (deskChrome.css .dc-nav-hi).
  const bar = useRef<HTMLDivElement>(null);
  const [barHi, setBarHi] = useState<{ x: number; w: number } | null>(null);
  const hiOn = (e: { currentTarget: HTMLElement }) => {
    const el = e.currentTarget;
    if (el.matches(":disabled")) return;
    setBarHi({ x: el.offsetLeft, w: el.offsetWidth });
  };
  // The menu pop-up closes on a press anywhere outside the dock.
  useEffect(() => {
    if (!menu) return;
    const on = (e: globalThis.PointerEvent) => {
      if (dock.current && e.target instanceof Node && !dock.current.contains(e.target)) setMenu(false);
    };
    document.addEventListener("pointerdown", on, true);
    return () => document.removeEventListener("pointerdown", on, true);
  }, [menu]);

  // Adaptive glass: the bar turns Tinted while any page is under it (white paper), Clear over the plain backdrop.
  const [overPage, setOverPage] = useState(true);
  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const on = () => {
      const d = dock.current?.getBoundingClientRect();
      if (!d) return;
      let hit = false;
      sc.querySelectorAll(".rv-page").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.left < d.right && r.right > d.left && r.top < d.bottom && r.bottom > d.top) hit = true;
      });
      setOverPage(hit);
    };
    on();
    // The pages and the bar settle after the first check (the PDF draws, the viewer fades and grows in), which once left the bar
    // Clear, and so white, over the page in dark theme (Dvija, 18 Dec): check again whenever any of them changes size, and on every
    // frame of the first second while the viewer opens.
    const ro = new ResizeObserver(on);
    ro.observe(sc);
    if (dock.current) ro.observe(dock.current);
    sc.querySelectorAll(".rv-page").forEach((el) => ro.observe(el));
    const t0 = performance.now();
    let raf = requestAnimationFrame(function tick() {
      on();
      if (performance.now() - t0 < 1000) raf = requestAnimationFrame(tick);
    });
    sc.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      sc.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [pages, zoom, ready]);

  // Which page is in view: the one that covers the middle of the window (or the nearest to it).
  const [page, setPage] = useState(1);
  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const on = () => {
      const mid = sc.getBoundingClientRect().top + sc.clientHeight / 2;
      let best = 1;
      let bestD = Infinity;
      sc.querySelectorAll(".rv-page").forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const d = mid < r.top ? r.top - mid : mid > r.bottom ? mid - r.bottom : 0;
        if (d < bestD) {
          bestD = d;
          best = i + 1;
        }
      });
      setPage(best);
    };
    on();
    sc.addEventListener("scroll", on, { passive: true });
    return () => sc.removeEventListener("scroll", on);
  }, [pages, zoom]);
  const print = () => {
    track("resume-print");
    printPdf();
  };
  return (
    <div
      ref={root}
      className="rv"
      role="dialog"
      aria-modal="true"
      aria-label="Résumé"
      data-blocks-scene
      style={ready ? undefined : { visibility: "hidden", pointerEvents: "none" }}
      onKeyDown={onKeyDown}
    >
      {/* The way out besides a click off the page and Esc (Dvija, 18 Dec): the glass cross, top left, over the plain backdrop. */}
      <CloseX label="Close the CV" glass="clear" onClick={close} />
      <div className="rv-dock" ref={dock} data-cursor-keep data-glass={overPage ? "tinted" : "clear"}>
        <div className="rv-menu-wrap" onMouseEnter={openMenu} onMouseLeave={leaveMenu}>
          <button
            type="button"
            className="rv-round"
            onClick={() => setMenu((m) => !m)}
            aria-label="Menu"
            title="Menu"
            aria-expanded={menu}
            aria-controls="rv-menu"
          >
            <Icon d={MENU} />
          </button>
          {/* One card, one list (Dvija, 18 Dec): every section but the CV, Essays included, in the Contact cards' look and motion. */}
          <div id="rv-menu" className="dc-contact rv-cards" data-open={menu || undefined} aria-hidden={menu ? undefined : true}>
            <nav className="dc-card" aria-label="Sections">
              <div className="dc-card-links">
                {[
                  ...NAV.filter((n) => n.key === "work" || n.key === "playground").map((n) => ({ label: n.label, href: n.href, action: n.action })),
                  { label: "Essays", href: "/writing", action: { type: "openSection", section: "writing" } as DeskAction },
                  ...NAV.filter((n) => n.key === "about" || n.key === "chat").map((n) => ({ label: n.label, href: n.href, action: n.action })),
                ].map((n) => (
                  <a
                    key={n.label}
                    href={n.href}
                    tabIndex={menu ? 0 : -1}
                    onClick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      setMenu(false);
                      dispatch(n.action);
                    }}
                  >
                    {n.label}
                  </a>
                ))}
              </div>
            </nav>
          </div>
        </div>
        <div className="rv-bar" ref={bar} onMouseLeave={() => setBarHi(null)}>
          <span className="rv-bar-hi" aria-hidden="true" data-on={barHi ? "" : undefined} style={barHi ? { transform: `translateX(${barHi.x}px)`, width: barHi.w } : undefined} />
          <span className="rv-title">Dvija Patel, résumé</span>
          <span className="rv-page-num" aria-live="polite">
            <span className="rv-pn-long">Page {page} of {pages}</span>
            <span className="rv-pn-short" aria-hidden="true">{page} / {pages}</span>
          </span>
          <span className="rv-sep" aria-hidden="true" />
          <button type="button" className="rv-btn rv-icon" onMouseEnter={hiOn} onFocus={hiOn} onClick={() => zoomTo(stepZoom(zoom, -1))} disabled={zoom <= MIN_ZOOM} aria-label="Zoom out" title="Zoom out">
            <Icon d={MINUS} />
          </button>
          <span className="rv-pct" aria-label={`Zoom ${pct} percent`}>
            {pct}%
          </span>
          <button type="button" className="rv-btn rv-icon" onMouseEnter={hiOn} onFocus={hiOn} onClick={() => zoomTo(stepZoom(zoom, 1))} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in" title="Zoom in">
            <Icon d={PLUS} />
          </button>
          <span className="rv-sep" aria-hidden="true" />
          <a className="rv-btn rv-icon" onMouseEnter={hiOn} onFocus={hiOn} href={PDF} download onClick={() => track("resume-download")} aria-label="Download PDF" title="Download PDF">
            <Icon d={DOWNLOAD} />
          </a>
          <button type="button" className="rv-btn rv-icon rv-print" onMouseEnter={hiOn} onFocus={hiOn} onClick={print} aria-label="Print" title="Print">
            <Icon d={PRINT} />
          </button>
        </div>
        <button
          type="button"
          className="rv-round"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          <ThemeIcon theme={theme} />
        </button>
      </div>
      <div
        ref={scroller}
        className={"rv-scroll" + (grabbing ? " rv-grabbing" : "")}
        tabIndex={0}
        aria-label="Résumé pages. Arrow keys scroll; plus, minus and 0 zoom; Escape or the close button closes."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className="rv-pages">
            {Array.from({ length: pages }, (_, i) => (
              <img
                key={i}
                ref={i === 0 ? firstPage : undefined}
                className="rv-page"
                data-cursor-keep
                src={`/assets/resume/page-${i + 1}.png`}
                alt={`Dvija Patel résumé, page ${i + 1} of ${pages}`}
                width={pageW}
                style={{ width: pageW, aspectRatio: `${PAGE_ASPECT}` }}
                draggable={false}
              />
            ))}
        </div>
      </div>
    </div>
  );
}
