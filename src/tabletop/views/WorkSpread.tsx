import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BOOK_POSE, spreadDesk } from "../bookPose.ts";
import { spreadRect } from "../deskSpace.ts";
import { WORK_ROWS, type WorkRow } from "../workIndex.ts";
import type { ViewProps } from "../views.ts";
import PhoneSheet from "./PhoneSheet.tsx";
import { useNarrow } from "./useNarrow.ts";
import { caseExit } from "./caseExit.ts";
import { PAGE_ASPECT, PAGE_H_DP, preloadCaseHeroes } from "../scene/caseHeroArt.ts";
import LeftPage from "./spread/LeftPage.tsx";
import { snapshotLeftPage } from "./spread/spreadArt.ts";
import { CONTENT, FH, FW, PRIMARY_LABEL, SECONDARY_LABEL, SPREAD_SLUGS, caseUrl, hasSpread, type SpreadSlug } from "./spread/spreadContent.ts";
import { paperColor } from "../paper.ts";
import Crease from "./Crease.tsx";
import Title from "../type/Title.tsx";
import { leftHotAt } from "./spread/leftHot.ts";
import "./workSpread.css";
import SpreadTitle from "./SpreadTitle.tsx";
import { WORK_LEFT_SRC } from "./workIndexArt.ts";
import { useViewReady } from "../viewReady.ts";

/**
 * The Work book, open: one spread that rotates through the projects (Dvija's Figma, 12 Dec: Index, Binddesk, Boeing, billy&buddy, greenera).
 * The right page is the index: INDEX at the top, the project rows stacked at the bottom over a plain footer strip, each row's foot under
 * the next. A row opens as an accordion: the rows above it rise to sit under INDEX, the rows below stay at the bottom, and the open row
 * fills the page between them in its project's colour, with the date, the description, "View Case-study" and (where there is one)
 * "Prototype". The left page shows the hovered or open project's own left page (spread/LeftPage); with neither it is plain paper.
 * A click opens a row (Dvija, 12 Dec: hover opening rows was confusing): a click anywhere on a closed row opens it (the address becomes
 * /work/<slug>, so a case study's Back returns to it), a click on the open row's title closes it, and "View Case-study" opens the case.
 * Hover only previews, as the previous index and anacuna.com do: the closed row takes its project's colour, rises over the row above (its whole
 * title shows) and its icon (or emoji) pops up from behind it (workSpread.css).
 * Laid exactly over the 3D pages (spreadDesk + spreadRect from the desk frame and BOOK_POSE). Sizes are the Figma's frame px (a page is
 * 1238.5 wide), as `--u` units of the page's width, so the same CSS draws the phone sheet.
 */

/**
 * Left pages for rows with no spread yet (coming soon): Figma's render of the project's thumbnail, shown like a spread's left page while
 * its row is hovered or open. OnCore: flasks over faint atom orbits on charcoal (Figma 273:45681, Dvija, 16 Dec).
 */
const THUMB_PAGES: Readonly<Record<string, { src: string; bg: string }>> = {
  trialops: { src: "/assets/work/thumbs/oncore.jpg", bg: "#252525" },
};
const LEFT_SLUGS: readonly string[] = [...SPREAD_SLUGS, ...Object.keys(THUMB_PAGES)];
const hasLeft = (slug: string) => hasSpread(slug) || slug in THUMB_PAGES;

/** Each side, as a share of the spread rectangle's width. Set to 0 if spreadRect ever matches the 3D pages exactly. */
const PAGE_BLEED = 0.0295;

/**
 * The left page: every project's left page stacked, the open one on top (fading in over 0.2 s) and the one it replaced beneath it
 * (still whole, so a cross-fade never shows paper through). With nothing open, the last page shown fades out to plain paper.
 */
function IndexLeft({ open, shown, pageW, pageH }: { open: string | null; shown: string | null; pageW: number; pageH: number }) {
  const [pair, setPair] = useState<{ top: string | null; under: string | null; fade: boolean }>({ top: null, under: null, fade: false });
  // The page shown is the hovered row's, else the open row's (Dvija, 14 Dec). Clicking the hovered row opens the very page already
  // up, so nothing changes here: it neither fades nor redraws.
  const target: string | null = shown && hasLeft(shown) ? shown : null;
  useEffect(() => {
    setPair((p) => (p.top === target ? p : { top: target, under: p.top ?? p.under, fade: true }));
  }, [target]);
  const k = pageW / FW;
  const artStyle: CSSProperties = { top: (pageH - FH * k) / 2, transform: `scale(${k})` };
  // The rest page covers the page (the project pages fit its width), so no paper shows round the blue.
  const kr = Math.max(pageW / FW, pageH / FH);
  const restStyle: CSSProperties = { left: (pageW - FW * kr) / 2, top: (pageH - FH * kr) / 2, transform: `scale(${kr})` };
  return (
    <div className="ws-left">
      {/* At rest: Figma's CASE STUDIES page (286:47464) under every project's page, its title live (spreadTitle.ts). */}
      <div className="ws-rest">
        <div className="ws-lp-art" style={restStyle}>
          <img className="ws-lp-thumb" src={WORK_LEFT_SRC} alt="" draggable={false} decoding="async" />
          <SpreadTitle which="work" />
        </div>
      </div>
      {LEFT_SLUGS.map((slug) => (
        <div
          key={slug}
          className="ws-lp"
          aria-hidden
          data-slug={slug}
          data-state={pair.top === slug ? "top" : pair.under === slug ? (pair.top ? "under" : "out") : "off"}
          // The open project's page: Bind Desk's card rises out of the box only then.
          data-hot={open === slug ? "true" : undefined}
          data-fade={pair.fade || undefined}
          style={{ background: THUMB_PAGES[slug]?.bg ?? paperColor(slug, "left") }}
        >
          <div className="ws-lp-art" style={artStyle}>
            {hasSpread(slug) ? (
              <LeftPage slug={slug} still />
            ) : (
              <img className="ws-lp-thumb" src={THUMB_PAGES[slug].src} alt="" draggable={false} decoding="async" />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({
  row,
  open,
  hot,
  onHover,
  onToggle,
  onOpenCase,
}: {
  row: WorkRow;
  open: boolean;
  hot: boolean;
  onHover: () => void;
  onToggle: () => void;
  onOpenCase: () => void;
}) {
  const style = {
    "--band": row.band,
    "--band-ink": row.ink,
    "--date-ink": row.dateInk,
    "--btn-bg": row.btn.bg,
    "--btn-ink": row.btn.ink,
    "--proto-ink": row.protoInk,
    "--tilt": `${row.tilt}deg`,
  } as CSSProperties;
  const slug = row.slug as SpreadSlug;
  const c = hasSpread(slug) ? CONTENT[slug] : null;
  const external = hasSpread(slug) ? caseUrl(slug) : "";
  const tab = open ? 0 : -1;
  // A row with no case study yet (available false) never opens: it shows "Coming soon" on hover instead of the buttons.
  const soon = !row.available;
  // A title too long to sit beside its tag and the sticker (Basket of Choices) breaks onto two lines once the sticker shows;
  // that row is taller and rises further on hover so the whole title shows (Dvija, 14 Dec).
  const topRef = useRef<HTMLDivElement>(null);
  const [wrapped, setWrapped] = useState(false);
  // Wrapped, the title's box would still span the whole column and push the tag to the far right; its widest line's width
  // (layout px) narrows the box to the text, so the tag sits just after it (Dvija, 16 Dec).
  const [lineW, setLineW] = useState(0);
  useEffect(() => {
    const top = topRef.current;
    const t = top?.querySelector<HTMLElement>(".wx-title");
    const p = top?.querySelector<HTMLElement>(".wx-pill");
    if (!top || !t || !p) return;
    // Whether title and tag fit beside the sticker's room on one line: measured with the room kept, whatever the row's state.
    const measure = () => {
      const keep = [top.style.paddingRight, top.style.marginRight, t.style.whiteSpace];
      top.style.paddingRight = "var(--sticker-room)";
      top.style.marginRight = "0px";
      t.style.whiteSpace = "nowrap";
      const cs = getComputedStyle(top);
      const room = top.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const need = t.scrollWidth + parseFloat(cs.columnGap) + p.offsetWidth;
      const wraps = need > room + 0.5;
      let widest = 0;
      if (wraps) {
        // Let it wrap as it will once the sticker shows, then take its widest line (rects are scaled by the spread; undo that).
        t.style.whiteSpace = "normal";
        const maxW = t.style.maxWidth;
        t.style.maxWidth = "none";
        const k = top.getBoundingClientRect().width / top.offsetWidth || 1;
        // The visible letters only: the title also carries a screen-reader copy (.t-sr) that would read as one long line.
        const rects = [...t.querySelectorAll<HTMLElement>("[aria-hidden='true']")].flatMap((el) => [...el.getClientRects()]);
        const lines = new Map<number, { l: number; r: number }>();
        for (const q of rects) {
          if (!q.width) continue;
          const key = Math.round(q.bottom / 4);
          const o = lines.get(key);
          lines.set(key, o ? { l: Math.min(o.l, q.left), r: Math.max(o.r, q.right) } : { l: q.left, r: q.right });
        }
        for (const o of lines.values()) widest = Math.max(widest, (o.r - o.l) / k);
        t.style.maxWidth = maxW;
      }
      [top.style.paddingRight, top.style.marginRight, t.style.whiteSpace] = keep;
      setWrapped(wraps);
      setLineW(widest ? Math.ceil(widest) + 1 : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(top);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);
  return (
    <li
      className="wx-row"
      data-slug={row.slug}
      data-open={open || undefined}
      data-hot={hot || undefined}
      data-wrap={wrapped || undefined}
      data-soon={soon || undefined}
      style={style}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") onHover();
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "touch") onHover();
      }}
      // A closed row opens from a click anywhere on it (its title button is the keyboard's way in).
      onClick={(e) => {
        if (!open && !(e.target as Element).closest(".wx-title")) onToggle();
      }}
    >
      <div ref={topRef} className="wx-top" style={lineW ? ({ "--line-w": `${lineW}px` } as CSSProperties) : undefined}>
        <button type="button" className="wx-title" aria-expanded={open} aria-disabled={soon || undefined} onClick={onToggle}>
          <Title text={row.title} />
        </button>
        <span className="wx-tagslot">
          <span className="wx-pill">{row.tag}</span>
          {soon ? <span className="wx-soon">Coming soon</span> : null}
        </span>
        <span className="wx-emoji" aria-hidden>
          {row.icon ? <img className="wx-icon" src={row.icon} alt="" draggable={false} /> : row.emoji}
        </span>
      </div>
      <div className="wx-body" aria-hidden={open ? undefined : true}>
        <p className="wx-date">
          {row.date.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </p>
        <div className="wx-side">
          <p className="wx-desc">{row.description}</p>
          <div className="wx-btns">
            {soon ? null : external ? (
              <a className="wx-btn" href={external} target="_blank" rel="noreferrer" tabIndex={tab} aria-label={`${PRIMARY_LABEL} (opens in a new tab): ${row.title}`}>
                {PRIMARY_LABEL}
              </a>
            ) : (
              <button type="button" className="wx-btn" tabIndex={tab} aria-label={`${PRIMARY_LABEL}: ${row.title}`} onClick={onOpenCase}>
                {PRIMARY_LABEL}
              </button>
            )}
            {c?.prototype && !soon ? (
              <a className="wx-proto" href={c.prototype} target="_blank" rel="noreferrer" tabIndex={tab} aria-label={`${SECONDARY_LABEL} (opens in a new tab): ${row.title}`}>
                {SECONDARY_LABEL}
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

export default function WorkSpread({ view, dispatch, frame }: ViewProps) {
  const open = view.kind === "book" && view.slug ? view.slug : null; // the row a click opened
  const readyRef = useViewReady<HTMLDivElement>("work");
  // The closed row under the pointer: it lifts so its whole title shows, and the left page plays its prototype.
  const [hover, setHover] = useState<string | null>(null);
  const peek = hover && hover !== open ? hover : null;
  const shownSlug = peek ?? open;
  const thumbUp = !!shownSlug && hasLeft(shownSlug);
  const listRef = useRef<HTMLOListElement>(null);
  const narrow = useNarrow();

  // Draw every section's pages now, while the index is up, so the first turn finds them ready (no first-build stall).
  useEffect(() => {
    if (!narrow) preloadCaseHeroes(PAGE_ASPECT);
  }, [narrow]);

  // Arrow keys move focus through the rows' titles (Enter or Space on a focused title is its native click).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const titles = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>(".wx-title") ?? []);
      if (!titles.length) return;
      const i = titles.findIndex((b) => b === document.activeElement);
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = i < 0 ? (step === 1 ? 0 : titles.length - 1) : Math.min(titles.length - 1, Math.max(0, i + step));
      e.preventDefault();
      titles[next]?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const box = useMemo(() => {
    const d = spreadDesk();
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) };
  }, [frame]);

  // After a click the rows slide (the accordion), and a row moving under a still pointer must not swap the left page: hovers wait
  // until the pointer itself moves again.
  const settling = useRef(false);
  const toggle = (row: WorkRow) => {
    settling.current = true;
    setHover(row.slug);
    act(row);
  };
  const act = (row: WorkRow) => dispatch(open === row.slug ? { type: "openSection", section: "work" } : { type: "openProject", slug: row.slug });

  const index = (
    <nav
      className="wx-page"
      aria-label="Work index"
      data-open={open ? true : undefined}
      onPointerLeave={() => setHover(null)}
      onPointerMove={(e) => {
        if (settling.current && (e.movementX || e.movementY)) settling.current = false;
      }}
    >
      <Title as="h2" className="wx-head" text="Index" />
      <ol ref={listRef} className="wx-rows">
        <li className="wx-gap" aria-hidden />
        {WORK_ROWS.map((row) => (
          <Row
            key={row.slug}
            row={row}
            open={open === row.slug}
            hot={peek === row.slug}
            onHover={() => {
              if (!settling.current) setHover(row.slug);
            }}
            // Coming-soon rows have no case study to open, so a click does nothing (the row still lifts on hover).
            onToggle={() => {
              if (row.available) toggle(row);
            }}
            onOpenCase={() => {
              // The case hero shrinks the book onto this spread: hand it the left page as it is now (where Billy & Buddy's coins came to rest).
              const svg = document.querySelector<SVGSVGElement>(`.ws-lp[data-slug="${row.slug}"] .ws-lp-art svg`);
              if (svg) snapshotLeftPage(row.slug, svg);
              dispatch({ type: "openCase", slug: row.slug });
            }}
          />
        ))}
        <li className="wx-foot" aria-hidden />
      </ol>
    </nav>
  );

  if (narrow) {
    return (
      <PhoneSheet label="Work" className="ws-sheet" onBack={() => dispatch({ type: "back" })}>
        {index}
      </PhoneSheet>
    );
  }

  // The 3D pages are about 6% wider than the nominal spread rectangle, so the spread bleeds out by PAGE_BLEED each side to run
  // edge to edge across the open pages (measured: white page edges sit 2.95% of the rectangle's width outside it at every size).
  const bleed = PAGE_BLEED * box.r.width;
  // The 3D pages are also taller than the nominal spread (PAGE_H_DP against box.d.h): the box bleeds out the same share top and bottom.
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

  // The index's paper is opaque, so it hides the 3D pages' crease: it lays the HTML crease (the same one) over itself.
  return (
    <>
      <div ref={readyRef} className={returning ? "ws-box ws-box-return" : "ws-box"} data-blocks-scene style={boxStyle} role="region" aria-label="Work">
        <div className="ws-inner" style={innerStyle}>
          {/* Clicking the left page closes the book (Dvija, 11 Dec). Under the left art, which lets clicks through. */}
          {/* Except over the shown thumbnail's own interaction (the jar, the bottles): there it keeps the click and shows no tooltip. */}
          {/* While a project's thumbnail is up (hovered or open row), the page is the thumbnail's: a click there only plays with it and
              never closes the book (Dvija, 14 Dec); the corner ✕ still closes it. */}
          <button
            type="button"
            className="ws-close"
            data-cursor-close
            data-thumb={thumbUp || undefined}
            aria-label="Close the book"
            title="Close the book"
            onPointerMove={(e) => {
              const hot = leftHotAt(e.clientX, e.clientY);
              const el = e.currentTarget;
              if (hot === el.hasAttribute("data-hot")) return;
              el.toggleAttribute("data-hot", hot);
              el.title = hot ? "" : "Close the book";
            }}
            onClick={(e) => {
              if (thumbUp && e.detail > 0) return;
              if (e.detail > 0 && leftHotAt(e.clientX, e.clientY)) return;
              dispatch({ type: "back" });
            }}
          />
          <IndexLeft open={open} shown={peek ?? open} pageW={innerW / 2} pageH={PAGE_H_DP} />
          <div className="ws-right">{index}</div>
        </div>
      </div>
      <Crease frame={frame} pageKey={open ?? "section:work"} className={returning ? "ws-crease ws-box-return" : "ws-crease"} />
    </>
  );
}
