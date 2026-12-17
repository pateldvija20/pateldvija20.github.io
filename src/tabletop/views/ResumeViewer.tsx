import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { toPx } from "../deskSpace.ts";
import { RESUME_RISEN, RISE_MS } from "../flat/resumeSheet.ts";
import { MAX_ZOOM, MIN_ZOOM, clampZoom, stepZoom, wheelFactor } from "../zoom.ts";
import type { ViewProps } from "../views.ts";
import "./resumeViewer.css";

const PDF = "/Dvija_Patel_Resume.pdf";
const PAGE_ASPECT = 612 / 792; // US Letter; the image's own size takes over once loaded
const GROW_MS = 500;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the risen sheet is in window px, as a transform that puts the first page (at its own rect `r`) exactly on top of it. */
function sheetTransform(frame: ViewProps["frame"], r: DOMRect): string {
  const c = toPx(frame, RESUME_RISEN.x, RESUME_RISEN.y);
  const s = (RESUME_RISEN.w * frame.scale) / r.width;
  return `translate(${c.x - (r.left + r.width / 2)}px, ${c.y - (r.top + r.height / 2)}px) rotate(${RESUME_RISEN.rot}deg) scale(${s})`;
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
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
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

  // 1x fits the page in the window (width and height), so 0.5x..4x is relative to "fit".
  // The controls float over the bottom of the window (the menu bar's place), so the page leaves room for them below.
  const barH = 84;
  const fitW = Math.max(160, Math.min(vw - (vw <= 520 ? 24 : 48), (vh - barH - 40) * PAGE_ASPECT, 980));
  const pageW = fitW * zoom;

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
    const ui = [...el.querySelectorAll<HTMLElement>(".rv-bar, .rv-page:not(:first-child)")];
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
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) gesture.current = null;
    setGrabbing(false);
  };

  // --- keys: + - 0, Esc, and the focus trap -------------------------------------------------
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation(); // the desk's own Esc handler on window would send a second "back"
      e.nativeEvent.stopImmediatePropagation();
      close();
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomTo(stepZoom(zoomRef.current, 1));
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomTo(stepZoom(zoomRef.current, -1));
    } else if (e.key === "0") {
      e.preventDefault();
      zoomTo(1);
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
      <div className="rv-bar">
        <span className="rv-title">Dvija Patel, résumé</span>
        <span className="rv-spacer" />
        <button type="button" className="rv-btn" onClick={() => zoomTo(stepZoom(zoom, -1))} disabled={zoom <= MIN_ZOOM} aria-label="Zoom out">
          &minus;
        </button>
        <button type="button" className="rv-btn rv-pct" onClick={() => zoomTo(1)} aria-label={`Zoom ${pct} percent, reset to fit`}>
          {pct}%
        </button>
        <button type="button" className="rv-btn" onClick={() => zoomTo(stepZoom(zoom, 1))} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in">
          +
        </button>
        <a className="rv-btn" href={PDF} download>
          Download
        </a>
        <button type="button" className="rv-btn" onClick={close}>
          Close
        </button>
      </div>
      <div
        ref={scroller}
        className={"rv-scroll" + (grabbing ? " rv-grabbing" : "")}
        tabIndex={0}
        aria-label="Résumé pages. Arrow keys scroll; plus, minus and 0 zoom."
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
