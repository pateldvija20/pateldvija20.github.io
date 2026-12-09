import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BOOK_POSE, spreadDesk } from "../bookPose.ts";
import { spreadRect } from "../deskSpace.ts";
import { WORK_ROWS, type WorkRow } from "../workIndex.ts";
import type { ViewProps } from "../views.ts";
import PhoneSheet from "./PhoneSheet.tsx";
import { useNarrow } from "./useNarrow.ts";
import ProjectSpread from "./ProjectSpread.tsx";
import { caseExit } from "./caseExit.ts";
import { PAGE_ASPECT, PAGE_H_DP, preloadCaseHeroes } from "../scene/caseHeroArt.ts";
import { emojiLeft, previewRect, slideBackDuration, slideDuration, slideShift } from "./titleSlide.ts";
import Crease from "./Crease.tsx";
import "./workSpread.css";

/**
 * The Work book, open: an HTML spread laid exactly over the 3D pages (spreadDesk + spreadRect from the desk frame and
 * BOOK_POSE, so it follows the book wherever those helpers put it). The index sits on the right page, edge to edge, in the
 * manner of anacuna.com's project list: one single-line uppercase size, 1px rules, rows that overlap (each is clipped by
 * the next), a small outlined pill. A title too long for the page slides back and forth while its row is hovered or focused, as anacuna's
 * `mover` does (min(0, box - (title + pill + gap)), linear, 100 px/s, easing back on leave); short titles never move.
 * The index is the right page only and its rows stack up from the top rule of a plain footer strip (no text; anacuna's footer height
 * relative to the type) at the page's bottom, each 1.2 x the font size high but 0.9 x apart, so the row below covers the foot of the title above
 * (anacuna's share: about a ninth of the caps). Hover (anacuna's hoverDesktop): the band in 0.1 s and a lift by the overlap in 0.4 s, so the
 * title shows whole; on leave the colour goes back in 0.2 s and the row drops after a 0.2 s delay. The tweens are CSS transitions with gsap's
 * power1.out curve. The project's emoji is anacuna's .content-img: it waits below the row, hidden behind the rows under it, and rises in 0.7 s
 * to sit a little above the row's top, just after the pill. Nothing else moves (no dimming, nudge or cursor card).
 * The left page is plain paper except a fixed preview box at its top left (Dvija's orange box): while a row is hovered or focused it shows that
 * project's hero image (the one its spread's left page shows), or for an unavailable project its emoji on its band; empty otherwise. It swaps with
 * a short fade. An unavailable row types "coming soon" into its pill and never opens. An available row dispatches `openProject`: the page turns
 * to that project's spread (ProjectSpread), whose button opens the case study.
 *
 * On the phone sheet (< 700 px) there is no hover, as on anacuna's mobile list: the same index at the same share of the page's width, as a
 * smaller version of the desktop one. A tap arms a row (band and lift, content shifts right, an arrow button slides in from the left, a long title slides); only
 * the arrow opens it, and tapping another row arms that one instead. Touch on a wider screen has no arrow: there the second tap on an
 * armed row opens it. No preview box on phones.
 */

const SOON = "coming soon";
/** Each side, as a share of the spread rectangle's width. Set to 0 if spreadRect ever matches the 3D pages exactly. */
const PAGE_BLEED = 0.0295;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useTypewriter(text: string, on: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) {
      setN(0);
      return;
    }
    if (reduced()) {
      setN(text.length);
      return;
    }
    let i = 0;
    setN(0);
    const id = window.setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) window.clearInterval(id);
    }, 40);
    return () => window.clearInterval(id);
  }, [on, text]);
  return text.slice(0, n);
}

type Art = { src: string; bg: string };

/** Each available project's hero image and backdrop, from the project data (the spread's own: projects.ts cardImage and heroBg), preloaded. */
function useArt(rows: WorkRow[]): Map<string, Art> {
  const [art, setArt] = useState<Map<string, Art>>(() => new Map());
  useEffect(() => {
    let live = true;
    void import("../caseStudy/projects").then(({ PROJECTS, cardImage }) => {
      if (!live) return;
      const m = new Map<string, Art>();
      for (const r of rows) {
        const p = r.available ? PROJECTS.find((x) => x.slug === r.slug) : undefined;
        if (p) m.set(r.slug, { src: cardImage(p), bg: p.heroBg ?? "#ECEEF2" });
      }
      for (const a of m.values()) {
        const img = new Image();
        img.decoding = "async";
        img.src = a.src;
      }
      setArt(m);
    });
    return () => {
      live = false;
    };
  }, [rows]);
  return art;
}

/**
 * The fixed preview box at the left page's top left (Dvija's orange box): empty paper with no frame until a row is hot, then that project's hero
 * image (or an unavailable project's emoji on its band) inside a 1px ink hairline. The box itself fades in (0.2 s) when the first row turns
 * hot and out when the last one cools; moving between rows swaps the picture at once, as anacuna swaps its row images, so a quick sweep down
 * the list never shows half-faded pictures or paper through them. The last picture stays in the box while it fades out.
 */
function Preview({ rows, hot, rect }: { rows: WorkRow[]; hot: number | null; rect: { x: number; y: number; w: number; h: number } }) {
  const art = useArt(rows);
  const last = useRef<number | null>(null);
  if (hot !== null) last.current = hot;
  const shown = hot ?? last.current;
  const style = { left: rect.x, top: rect.y, width: rect.w, height: rect.h } as CSSProperties;
  return (
    <div className="ws-pv" style={style} data-any={hot !== null || undefined} aria-hidden>
      {rows.map((r) => {
        const a = art.get(r.slug);
        return (
          <div key={r.slug} className="ws-pv-art" data-on={shown === r.n || undefined} style={{ background: a?.bg ?? r.band }}>
            {a ? <img src={a.src} alt="" draggable={false} /> : <span className="ws-pv-emoji">{r.emoji}</span>}
          </div>
        );
      })}
    </div>
  );
}

function IndexRow({
  row,
  hot,
  armed,
  narrow,
  onHot,
  onCool,
  onActivate,
  onOpen,
}: {
  row: WorkRow;
  hot: boolean;
  armed: boolean;
  narrow: boolean;
  onHot: () => void;
  onCool: () => void;
  onActivate: () => void;
  onOpen: () => void;
}) {
  const typing = !row.available && hot;
  const typed = useTypewriter(SOON, typing);
  const liRef = useRef<HTMLLIElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const linkRef = useRef<HTMLButtonElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const backRef = useRef<Animation | null>(null);
  // A title wider than the row slides while the row is hot (desktop: pointer or focus) or armed (phone), as anacuna's `mover`.
  const slideOn = narrow ? armed : hot;
  const canShift = narrow && row.available;
  useEffect(() => {
    const line = lineRef.current;
    const link = linkRef.current;
    const li = liRef.current;
    if (!slideOn || !line || !link || !li || reduced() || typeof line.animate !== "function") return;
    // The phone's armed row is pushed right by the arrow (20cqw of the sheet) and cut there: that much less box.
    const box = link.clientWidth - (canShift ? 0.2 * (li.parentElement?.clientWidth ?? li.clientWidth) : 0);
    // The content's own width: the pill's right edge plus the line's right padding (not scrollWidth, which the line's min-width of 100% pads out
    // to the full row, so on the phone, where the arrow narrows the box, every armed row would slide by the arrow's width). The padding is
    // slack: a pill that ends inside it is still whole on the page, so that row does not slide.
    const pad = parseFloat(getComputedStyle(line).paddingRight) || 0;
    const pillEl = pillRef.current;
    const content = pillEl ? pillEl.offsetLeft + pillEl.offsetWidth + pad : line.scrollWidth;
    const shift = slideShift(box, content, pad);
    if (shift >= 0) return;
    backRef.current?.cancel();
    const a = line.animate([{ transform: "translateX(0px)" }, { transform: `translateX(${shift}px)` }], {
      duration: slideDuration(shift) * 1000,
      iterations: Infinity,
      direction: "alternate",
      easing: "linear",
    });
    return () => {
      const x = new DOMMatrixReadOnly(getComputedStyle(line).transform).m41;
      a.cancel();
      if (Math.abs(x) > 0.5) {
        const b = line.animate([{ transform: `translateX(${x}px)` }, { transform: "translateX(0px)" }], {
          duration: slideBackDuration(x) * 1000,
          easing: "cubic-bezier(0.5, 1, 0.89, 1)",
        });
        backRef.current = b;
      }
    };
  }, [slideOn, canShift]);
  // The emoji sits just after the pill when it fits there, else inside the page's right edge.
  const [emojiX, setEmojiX] = useState(0);
  useLayoutEffect(() => {
    const li = liRef.current;
    const pillEl = pillRef.current;
    if (!li || !pillEl || narrow) return;
    const measure = () => {
      const f = parseFloat(getComputedStyle(li).fontSize);
      const end = pillEl.offsetLeft + pillEl.offsetWidth;
      const x = emojiLeft(li.clientWidth, end, f);
      setEmojiX((p) => (Math.abs(p - x) < 0.5 ? p : x));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(li);
    ro.observe(pillEl);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [row.tag, row.n, narrow]);
  const pill = (
    <span ref={pillRef} className={typing ? "ws-pill ws-caret" : "ws-pill"} aria-hidden>
      {typing ? (
        <>
          {typed}
          <i className="ws-ci" />
          <span className="ws-rest">{SOON.slice(typed.length)}</span>
        </>
      ) : (
        row.tag
      )}
    </span>
  );
  const style = { "--band": row.band, "--emoji-x": emojiX ? `${emojiX}px` : undefined } as unknown as CSSProperties;
  return (
    <li
      ref={liRef}
      className="ws-item"
      style={style}
      data-hot={hot}
      data-armed={armed}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") {
          onHot();
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "touch") onCool();
      }}
    >
      {narrow && row.available ? (
        <button
          type="button"
          className="ws-go"
          tabIndex={armed ? 0 : -1}
          aria-hidden={armed ? undefined : true}
          aria-label={`Open ${row.title}`}
          onClick={onOpen}
        >
          <span>
            <svg width="100%" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M2 8h12M9 3l5 5-5 5" />
            </svg>
          </span>
        </button>
      ) : null}
      <button
        ref={linkRef}
        type="button"
        className="ws-link"
        data-row={row.n}
        aria-disabled={row.available ? undefined : true}
        aria-label={row.available ? row.title : `${row.title}, ${SOON}`}
        onFocus={onHot}
        onBlur={onCool}
        onClick={onActivate}
      >
        <span className="ws-clip">
          <span ref={lineRef} className="ws-line">
            <span className="ws-title" aria-hidden>
              {row.title}
            </span>
            {pill}
          </span>
        </span>
      </button>
      {narrow ? null : (
        <span className="ws-img" aria-hidden>
          <span>{row.emoji}</span>
        </span>
      )}
    </li>
  );
}

/** The Work book: the index, or (when the view names a project) that project's own spread. */
export default function WorkSpread(props: ViewProps) {
  const v = props.view;
  const slug = v.kind === "book" ? v.slug : undefined;
  return slug ? <ProjectSpread key={slug} slug={slug} frame={props.frame} dispatch={props.dispatch} /> : <WorkIndex {...props} />;
}

function WorkIndex({ dispatch, frame }: ViewProps) {
  const [hot, setHot] = useState<number | null>(null); // the row under the pointer or holding focus
  const [armed, setArmed] = useState<number | null>(null); // touch: the row that has been tapped once
  const pointerType = useRef("mouse");
  const listRef = useRef<HTMLOListElement>(null);
  const narrow = useNarrow();

  // Draw every project's and section's pages now, while the index is up, so the first turn finds them ready (no first-build stall).
  useEffect(() => {
    if (!narrow) preloadCaseHeroes(PAGE_ASPECT);
  }, [narrow]);

  // Arrow keys move focus through the rows (Enter or Space on a focused row is its native click).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const links = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>(".ws-link") ?? []);
      if (!links.length) return;
      const i = links.findIndex((b) => b === document.activeElement);
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = i < 0 ? (step === 1 ? 0 : links.length - 1) : Math.min(links.length - 1, Math.max(0, i + step));
      e.preventDefault();
      links[next]?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const box = useMemo(() => {
    const d = spreadDesk();
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) };
  }, [frame]);

  const open = (row: WorkRow) => {
    if (row.available) {
      dispatch({ type: "openProject", slug: row.slug });
    }
  };

  const activate = (row: WorkRow) => {
    // Phones (anacuna's mobile list): a tap arms the row; only its arrow (.ws-go) opens it. Touch on a wider screen has no arrow: the
    // first tap arms, the second opens. Unavailable rows only ever arm (and type).
    if (narrow || (pointerType.current === "touch" && armed !== row.n)) {
      setArmed(row.n);
      setHot(row.n);
      return;
    }
    open(row);
  };

  const list = (
    <nav
      className="ws-index"
      aria-label="Work index"
      onPointerDownCapture={(e) => {
        pointerType.current = e.pointerType;
      }}
    >
      <ol ref={listRef}>
        {WORK_ROWS.map((row) => (
          <IndexRow
            key={row.slug}
            row={row}
            hot={hot === row.n}
            armed={armed === row.n}
            narrow={narrow}
            onHot={() => setHot(row.n)}
            onCool={() => setHot((h) => (h === row.n && armed !== row.n ? null : h))}
            onActivate={() => activate(row)}
            onOpen={() => open(row)}
          />
        ))}
      </ol>
      {narrow ? null : <div className="ws-foot" aria-hidden />}
    </nav>
  );

  if (narrow) {
    return (
      <PhoneSheet label="Work" className="ws-sheet" onBack={() => dispatch({ type: "back" })}>
        {list}
      </PhoneSheet>
    );
  }

  // The 3D pages are about 6% wider than the nominal spread rectangle, so the index bleeds out by PAGE_BLEED each side to run
  // edge to edge across the open pages (measured: white page edges sit 2.95% of the rectangle's width outside it at every size).
  const bleed = PAGE_BLEED * box.r.width;
  // The 3D pages are also taller than the nominal spread (PAGE_H_DP against box.d.h): the box bleeds out the same share top and bottom, so
  // the bottom-anchored rows end on the page's own bottom edge.
  const bleedY = (box.r.height * (PAGE_H_DP / box.d.h - 1)) / 2;
  const boxStyle: CSSProperties = {
    left: box.r.left - bleed,
    top: box.r.top - bleedY,
    width: box.r.width + 2 * bleed,
    height: box.r.height + 2 * bleedY,
    transform: `rotate(${box.r.rotDeg}deg)`,
  };
  const innerW = box.d.w * (1 + 2 * PAGE_BLEED);
  const innerStyle: CSSProperties = { width: innerW, height: PAGE_H_DP, transform: `scale(${frame.scale})` };
  // Coming back from a case, the spread fades in at once (the first-open delay is for the book swinging open).
  const returning = performance.now() - caseExit.at < 2000;

  // The index is the one spread view whose paper is opaque, so it hides the 3D pages' crease: it lays the HTML crease (the same one) over
  // itself. The other spread views are transparent at the spine and show the 3D crease, so they draw none (one layer at a time, never two).
  return (
    <>
      <div className={returning ? "ws-box ws-box-return" : "ws-box"} data-blocks-scene style={boxStyle} role="region" aria-label="Work">
        <div className="ws-inner" style={innerStyle}>
          <Preview rows={WORK_ROWS} hot={hot} rect={previewRect(innerW / 2, PAGE_H_DP)} />
          <div className="ws-right">{list}</div>
        </div>
      </div>
      <Crease frame={frame} className={returning ? "ws-crease ws-box-return" : "ws-crease"} />
    </>
  );
}
