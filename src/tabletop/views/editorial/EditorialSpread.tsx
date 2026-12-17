import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import Stamp from "./Stamp.tsx";
import { EDITORIAL, PAGE_W, TYPE } from "./editorialContent.ts";
import type { Line, Rect } from "./editorialFlow.ts";
import { clampImage, clampToLeftPage, defaultImageRect, layoutSingle, layoutSpread, type BlockLayout } from "./editorialLayout.ts";
import { SHADE_W, shadeCss } from "./editorialShade.ts";
import { editorialSession } from "./editorialSession.ts";
import { typeFor, type Type } from "./editorialType.ts";
import { paperNoiseUrl } from "./paperNoise.ts";
import { PROTOTYPE } from "../../caseStudy/bindDeskLinks.ts";
import "./editorial.css";

/**
 * The Bind Desk spread as an editorial layout. Both pages are one interaction area: the case-study picture can be picked up (mouse or touch)
 * and put down anywhere inside the open book's outer bounds, the spine included, and the words on both pages flow around it as it moves.
 * The layout is plain line layout (editorialFlow.ts / editorialLayout.ts): for each line the picture's rectangle plus a gap is taken out of
 * the column and the free spans are filled word by word, so nothing overlaps, nothing runs off a page and the order never changes. While a
 * drag runs, the pointer is read once per animation frame, and only that frame's layout is made (about 40 short lines on two pages).
 * Everything is drawn in the Figma frame's px (a page is 864 wide) and scaled to the book, so the type and the gaps keep the design's proportions.
 */

const STAMP_SEEDS = [3, 11, 5, 17, 9];

/** The type for a layout, re-measured when the font arrives. */
function useType(size: number, lineH: number): Type {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const fonts = document.fonts;
    const bump = () => setRev((r) => r + 1);
    fonts?.addEventListener?.("loadingdone", bump);
    void fonts?.ready.then(bump);
    return () => fonts?.removeEventListener?.("loadingdone", bump);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => typeFor(size, lineH), [size, lineH, rev]);
}

/** Picks the picture up and puts it down: pointer capture, one layout per animation frame, keys as the other way to move it. */
function useImageDrag(stage: RefObject<HTMLElement | null>, spreadW: number, clamp: (r: Rect) => Rect, rect: Rect, setRect: (r: Rect) => void) {
  const [grab, setGrab] = useState(false);
  const [moved, setMoved] = useState(editorialSession.pos !== null);
  const drag = useRef<{ id: number; dx: number; dy: number; k: number; left: number; top: number } | null>(null);
  const want = useRef<{ x: number; y: number } | null>(null);
  const raf = useRef(0);
  const live = useRef(rect);
  live.current = rect;

  const put = useCallback(
    (x: number, y: number) => {
      const r = clamp({ ...live.current, x, y });
      if (r.x === live.current.x && r.y === live.current.y) return;
      live.current = r;
      editorialSession.pos = { x: r.x, y: r.y };
      // Committed inside this frame, so the picture and the words under it never differ by a frame.
      flushSync(() => setRect(r));
    },
    [clamp, setRect],
  );

  const tick = useCallback(() => {
    raf.current = 0;
    const w = want.current;
    const d = drag.current;
    if (w && d) put(w.x, w.y);
  }, [put]);

  const end = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
    const w = want.current;
    if (drag.current && w) put(w.x, w.y);
    drag.current = null;
    want.current = null;
    setGrab(false);
    if (editorialSession.dragging) {
      editorialSession.dragging = false;
      editorialSession.lastEnd = performance.now();
      editorialSession.onSettle?.();
    }
  }, [put]);

  useEffect(
    () => () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      editorialSession.dragging = false;
    },
    [],
  );

  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if ((e.pointerType === "mouse" && e.button !== 0) || drag.current) return;
      const el = stage.current;
      if (!el) return;
      const b = el.getBoundingClientRect();
      const k = b.width / spreadW;
      drag.current = { id: e.pointerId, dx: (e.clientX - b.left) / k - live.current.x, dy: (e.clientY - b.top) / k - live.current.y, k, left: b.left, top: b.top };
      want.current = { x: live.current.x, y: live.current.y };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that is already gone (a synthetic event): the drag still works from the element's own events.
      }
      e.preventDefault();
      editorialSession.dragging = true;
      setGrab(true);
      setMoved(true);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      want.current = { x: (e.clientX - d.left) / d.k - d.dx, y: (e.clientY - d.top) / d.k - d.dy };
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      if (drag.current?.id === e.pointerId) end();
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
      if (drag.current?.id === e.pointerId) end();
    },
    onLostPointerCapture: (e: ReactPointerEvent<HTMLElement>) => {
      if (drag.current?.id === e.pointerId) end();
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      const step = e.shiftKey ? 96 : 24;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      if (!dx && !dy) return;
      // The arrows move the picture here; they must not also reach the desk's own arrow keys (turning or leaving the page).
      e.preventDefault();
      e.stopPropagation();
      setMoved(true);
      put(live.current.x + dx, live.current.y + dy);
      editorialSession.lastEnd = performance.now();
      editorialSession.onSettle?.();
    },
  };
  return { grab, moved, handlers };
}

function Words({ lines, type, className }: { lines: Line[]; type: Type; className?: string }) {
  return (
    <>
      {lines.map((l, i) => (
        <span key={i} className={className ? `ed-line ${className}` : "ed-line"} aria-hidden style={{ left: l.x, top: l.y, height: type.lineH, lineHeight: `${type.lineH}px`, wordSpacing: l.wordSpacing || undefined }}>
          {l.text}
        </span>
      ))}
    </>
  );
}

/** "Read Case-study →": the words underlined, the arrow after them plain. */
function CtaText({ text }: { text: string }) {
  const i = text.indexOf(" \u2192");
  if (i < 0) return <>{text}</>;
  return (
    <>
      <span className="ed-cta-label">{text.slice(0, i)}</span>
      {text.slice(i)}
    </>
  );
}

function Blocks({ b, type, onOpen, label }: { b: BlockLayout; type: Type; onOpen: () => void; label: string }) {
  return (
    <>
      <Words lines={b.meta} type={type} />
      <Words lines={b.title} type={type} />
      <Words lines={b.description} type={type} />
      {b.cta ? (
        <button type="button" className="ed-cta" data-blocks-scene aria-label={label} style={{ left: b.cta.x, top: b.cta.y, height: type.lineH, lineHeight: `${type.lineH}px` }} onClick={onOpen}>
          <CtaText text={b.cta.text} />
        </button>
      ) : null}
    </>
  );
}

function Picture({ rect, grab, moved, handlers, radius, hint }: { rect: Rect; grab: boolean; moved: boolean; handlers: ReturnType<typeof useImageDrag>["handlers"]; radius?: number; hint: string }) {
  const video = useRef<HTMLVideoElement>(null);
  // A silent loop of the prototype, playing only while on screen; with reduced motion it holds on its poster.
  useEffect(() => {
    const el = video.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.muted = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const im = EDITORIAL.image;
  const stop = (e: ReactPointerEvent<HTMLElement>) => e.stopPropagation();
  return (
    <div
      className="ed-img"
      data-blocks-scene
      data-grab={grab || undefined}
      data-moved={moved || undefined}
      role="button"
      tabIndex={0}
      aria-label="Case-study image. Drag it, or use the arrow keys, to move it over the pages; the text flows around it."
      style={{ width: rect.w, height: rect.h, transform: `translate3d(${rect.x}px, ${rect.y}px, 0)` }}
      {...handlers}
    >
      <div className="ed-img-face" style={radius ? { borderRadius: radius } : undefined}>
        <video ref={video} muted loop playsInline preload="metadata" poster={im.src} draggable={false} aria-hidden>
          <source src={im.src.replace(/\.jpg$/, ".webm")} type="video/webm" />
          <source src={im.src.replace(/\.jpg$/, ".mp4")} type="video/mp4" />
        </video>
        <span className="ed-face-rim" aria-hidden style={radius ? { borderRadius: radius } : undefined} />
        <span className="ed-hint" aria-hidden>
          {hint}
        </span>
        <a
          className="ed-proto"
          href={PROTOTYPE}
          target="_blank"
          rel="noreferrer"
          draggable={false}
          onPointerDown={stop}
          onPointerMove={stop}
          onPointerUp={stop}
          onKeyDown={(e) => e.stopPropagation()}
        >
          Open prototype <span aria-hidden>↗</span>
          <span className="ed-sr">(opens in a new tab)</span>
        </a>
      </div>
    </div>
  );
}

/** The two pages. `width` and `height` are the printed pages' size in desk px (as the 3D pages are); `top` where the pages' top lies in the same box. */
export default function EditorialSpread({ width, height, top, title, onOpen }: { width: number; height: number; top: number; title: string; onOpen: () => void }) {
  const type = useType(TYPE.size, TYPE.lineHeight);
  const s = width / 2 / PAGE_W;
  const pageH = height / s;
  const clamp = useCallback((r: Rect) => clampToLeftPage(r, pageH), [pageH]);
  const [rect, setRect] = useState<Rect>(() => clamp({ ...defaultImageRect(), ...(editorialSession.pos ?? {}) }));
  const stage = useRef<HTMLDivElement>(null);
  const { grab, moved, handlers } = useImageDrag(stage, 2 * PAGE_W, clamp, rect, setRect);
  const layout = useMemo(() => layoutSpread(rect, type, pageH), [rect, type, pageH]);
  const noise = useMemo(() => ({ ["--ed-noise" as string]: `url("${paperNoiseUrl()}")` }) as CSSProperties, []);
  const label = `Read Case-study: ${title}`;
  const textStyle: CSSProperties = { fontSize: type.fontPx };
  const im = EDITORIAL.image;

  return (
    <div className="ed" style={{ top, width, height }}>
      <div ref={stage} className="ed-stage" style={{ ...noise, width: 2 * PAGE_W, height: pageH, transform: `scale(${s})` }}>
        <div className="ed-page ed-left" style={{ left: 0, width: PAGE_W, height: pageH }}>
          <div className="ed-text" style={textStyle}>
            <Words lines={layout.left} type={type} />
          </div>
        </div>
        <div className="ed-page ed-right" style={{ left: PAGE_W, width: PAGE_W, height: pageH }}>
          <div className="ed-text" style={{ ...textStyle, left: 0 }}>
            <Blocks b={layout.right} type={type} onOpen={onOpen} label={label} />
          </div>
        </div>
        <div className="ed-crease" style={{ left: PAGE_W - SHADE_W, width: SHADE_W, height: pageH, background: shadeCss(0) }} aria-hidden />
        <div className="ed-crease" style={{ left: PAGE_W, width: SHADE_W, height: pageH, background: shadeCss(1) }} aria-hidden />
        <Picture rect={rect} grab={grab} moved={moved} handlers={handlers} radius={im.radius} hint="Drag to move" />
        <div className="ed-stamps" aria-hidden>
          {[...EDITORIAL.stamps.left.map((p) => ({ ...p, dx: 0 })), ...EDITORIAL.stamps.right.map((p) => ({ ...p, dx: PAGE_W }))].map((p, i) => (
            <Stamp key={i} word={p.word} seed={STAMP_SEEDS[i % STAMP_SEEDS.length]} className="ed-stamp" style={{ left: p.x + p.dx, top: p.y, transform: `rotate(${p.rot}deg)` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The phone's single page: the right page's blocks, then the body, around a picture that moves within the page. */
export function EditorialSheet({ onOpen, title }: { onOpen: () => void; title: string }) {
  const type = useType(EDITORIAL.narrow.size, Math.round(EDITORIAL.narrow.size * 1.5));
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 350, h: 560 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setSize({ w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const iw = Math.round(size.w * EDITORIAL.narrow.imageShare);
  const ih = Math.round((iw * EDITORIAL.image.h) / EDITORIAL.image.w);
  const clamp = useCallback((r: Rect) => clampImage(r, { w: size.w, h: size.h }), [size.w, size.h]);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const rect = useMemo(() => clamp({ x: pos?.x ?? size.w - iw - 14, y: pos?.y ?? size.h - ih - 22, w: iw, h: ih }), [pos, size.w, size.h, iw, ih, clamp]);
  const { grab, moved, handlers } = useImageDrag(box, size.w, clamp, rect, (r) => setPos({ x: r.x, y: r.y }));
  const { blocks, body } = useMemo(() => layoutSingle(rect, type, size.w, size.h), [rect, type, size.w, size.h]);
  const noise = useMemo(() => ({ ["--ed-noise" as string]: `url("${paperNoiseUrl()}")` }) as CSSProperties, []);
  const label = `Read Case-study: ${title}`;
  const textStyle: CSSProperties = { fontSize: type.fontPx };
  return (
    <div ref={box} className="ed-sheet" style={{ ...noise, height: "calc(100dvh - 128px)", minHeight: 420 }}>
      <div className="ed-page">
        <div className="ed-text ed-body" style={textStyle}>
          <Words lines={body} type={type} />
        </div>
        <div className="ed-text" style={textStyle}>
          <Blocks b={blocks} type={type} onOpen={onOpen} label={label} />
        </div>
      </div>
      <Picture rect={rect} grab={grab} moved={moved} handlers={handlers} radius={8} hint="Drag to move" />
      <div className="ed-stamps" aria-hidden>
        <Stamp word="APPROVED" seed={3} className="ed-stamp" style={{ left: size.w - 120, top: size.h * 0.45, transform: "rotate(12.8deg) scale(0.5)" }} />
        <Stamp word="DENIED" seed={9} className="ed-stamp" style={{ left: -40, top: 60, transform: "rotate(20.2deg) scale(0.42)" }} />
      </div>
    </div>
  );
}
