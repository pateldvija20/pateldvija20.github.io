import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BOOK_BOARD, BOOK_POSE, BOOK_SIZE, SPREAD_PAGE, spreadDesk } from "../bookPose.ts";
import { DP_PER_UNIT, spreadRect } from "../deskSpace.ts";
import type { ViewProps } from "../views.ts";
import PhoneSheet from "./PhoneSheet.tsx";
import { useNarrow } from "./useNarrow.ts";
import { createPortal } from "react-dom";
import { playCat, type PlayCard, type PlayProject } from "../playground/projects.ts";
import { copyText } from "../playground/lab/copy.ts";
import HacksvitThumb from "../playground/HacksvitThumb.tsx";
import { PLAY_FIG, PLAY_FONTS, PLAY_GRID, PLAY_HEAD, PLAY_LEFT_SRC, layoutPlayGrid, layoutPlayHead, playFiltered, playRatio as playRatioOf, playWide, type PlayFilter, type PlayPick } from "./playPage.ts";
import "./playgroundView.css";
import SpreadTitle from "./SpreadTitle.tsx";
import Crease from "./Crease.tsx";
import { useViewReady } from "../viewReady.ts";
import CloseX from "../CloseX.tsx";

/** The composed thumbnails, by the name a project gives in `thumb`. */
const THUMBS = { hacksvit: HacksvitThumb, stamp: lazy(() => import("../playground/items/stamp/StampCover.tsx")),
  icons: lazy(() => import("../playground/items/icons/Icons.tsx")),
  onboarding: lazy(() => import("../playground/items/onboarding/Thumb.tsx")),
};

/**
 * Playground (Dvija, 16 Dec; Figma 291:47997 and 292:48145; layout and colours in playPage.ts): the open book's left page is the purple
 * gradient with the PLAY GROUND wordmark; the right page has the Exploration / Tools toggle and the chips, and the projects' grid under
 * them. A card opens its project on its own sheet that slides up over the book (a portal over the whole window): the close cross, the
 * title and story, Previous and Next down the left, the gallery on the right. Esc or the cross slides it down again.
 */

const Bottle = lazy(() => import("../playground/Bottle.tsx"));

/**
 * A silent screen recording: muted, looping, playing only while on screen (and not at all under reduced motion, where it waits on its
 * poster with controls). A click brings up the browser's controls (scrub, fullscreen).
 */
function VideoCard({ card }: { card: Extract<PlayCard, { kind: "video" }> }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [controls, setControls] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setControls(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <div className="pg-card">
      <video
        ref={ref}
        className="pg-video"
        src={card.webm ? undefined : card.src}
        poster={card.poster}
        aria-label={card.label}
        style={{ aspectRatio: String(card.ratio) }}
        muted
        loop
        playsInline
        preload="metadata"
        controls={controls}
        onClick={() => setControls(true)}
      >
        {card.webm ? (
          <>
            <source src={card.webm} type="video/webm" />
            <source src={card.src} type="video/mp4" />
          </>
        ) : null}
      </video>
    </div>
  );
}

/** A lab card's module, loaded only when its sheet opens. */
function LabCard({ card }: { card: Extract<PlayCard, { kind: "lab" }> }) {
  const Mod = useMemo(
    () =>
      lazy(async () => {
        const [{ default: mod }, { default: Lab }] = await Promise.all([card.load(), import("../playground/lab/Lab.tsx")]);
        const Loaded = () => <Lab mod={mod} />;
        return { default: Loaded };
      }),
    [card],
  );
  return (
    <div className="pg-card">
      <Suspense fallback={null}>
        <Mod />
      </Suspense>
    </div>
  );
}

function ToolCard({ card }: { card: Extract<PlayCard, { kind: "tool" }> }) {
  const Tool = useMemo(() => lazy(card.load), [card]);
  return (
    <div className="pg-card pg-card-tool" role="group" aria-label={card.label} style={card.bg ? ({ "--card-bg": card.bg } as CSSProperties) : undefined}>
      {/* The clip of the piece in use, small at the top right (Dvija, 15 Dec); the live piece below it. */}
      {card.pip ? (
        <div className="pg-pip">
          <div className="pg-pip-clip">
          <video poster={card.pip.poster} aria-label={card.pip.label} autoPlay muted loop playsInline>
            {card.pip.webm ? <source src={card.pip.webm} type="video/webm" /> : null}
            <source src={card.pip.src} type="video/mp4" />
          </video>
          </div>
        </div>
      ) : null}
      <div className="pg-tool-live">
        <Suspense fallback={null}>
          <Tool />
        </Suspense>
      </div>
    </div>
  );
}

function StillsCard({ card }: { card: Extract<PlayCard, { kind: "stills" }> }) {
  return (
    <>
      {card.items.map((it) => (
        <div key={it.src} className="pg-card">
          {it.video ? (
            <video className="pg-video" poster={it.src} aria-label={it.alt} style={{ aspectRatio: String(it.ratio) }} muted loop playsInline preload="none" controls>
              <source src={it.video.webm} type="video/webm" />
              <source src={it.video.mp4} type="video/mp4" />
            </video>
          ) : (
            <img src={it.src} alt={it.alt} style={{ aspectRatio: String(it.ratio) }} draggable={false} />
          )}
        </div>
      ))}
      {card.caption ? <p className="pg-caption">{card.caption}</p> : null}
    </>
  );
}

/** One copy row: the word, and a button that copies its string (loaded on the first click). */
function CopyRow({ word, load, onManual }: { word: "Code" | "Prompt"; load: () => Promise<string>; onManual: (word: string, text: string) => void }) {
  const text = useRef<string | null>(null);
  const timer = useRef(0);
  const [done, setDone] = useState(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const lower = word.toLowerCase();
  const copy = async () => {
    try {
      text.current ??= await load();
    } catch {
      return;
    }
    if ((await copyText(text.current)) === "manual") return onManual(word, text.current);
    setDone(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 1600);
  };
  return (
    <div className="pg-copy-row">
      <button type="button" className="pg-copy-btn" onClick={copy} aria-label={`Copy ${lower}`} title={`Copy ${lower}`} data-done={done || undefined}>
        {done ? (
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" aria-hidden>
            <rect x="7" y="7" width="9" height="9" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M13 5.2A2.2 2.2 0 0 0 10.8 3H5.2A2.2 2.2 0 0 0 3 5.2v5.6A2.2 2.2 0 0 0 5.2 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )}
        <span>{word}</span>
      </button>
      <span className="pg-sr" aria-live="polite">
        {done ? `${word} copied` : ""}
      </span>
    </div>
  );
}

/** The sheet's Code and Prompt rows; where the clipboard refuses, the text appears to copy by hand. */
function CopyRows({ copy }: { copy: NonNullable<PlayProject["copy"]> }) {
  const [manual, setManual] = useState<{ word: string; text: string } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!manual) return;
    area.current?.focus({ preventScroll: true });
    area.current?.select();
  }, [manual]);
  const close = () => setManual(null);
  return (
    <div className="pg-copies">
      {copy.code ? <CopyRow word="Code" load={copy.code} onManual={(word, text) => setManual({ word, text })} /> : null}
      {copy.prompt ? <CopyRow word="Prompt" load={copy.prompt} onManual={(word, text) => setManual({ word, text })} /> : null}
      {manual ? (
        <div className="pg-copy-manual" role="group" aria-label={`Copy the ${manual.word.toLowerCase()} by hand`}>
          <textarea
            ref={area}
            className="pg-copy-text"
            readOnly
            value={manual.text}
            aria-label={manual.word}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                e.nativeEvent.stopImmediatePropagation();
                close();
              }
            }}
          />
          <div className="pg-copy-foot">
            <span>Press ⌘C to copy</span>
            <button type="button" className="pg-copy-close" onClick={close}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The gallery's rows: each card on its own, except runs of half cards, two to a row (the Stickers' singles, Dvija 19 Dec); a tall
 * card takes the next two half cards into a block of two columns: itself two rows high on the left, the two stacked on the right
 * (the Icons' phone, 21 Dec). */
type Row = { cards: PlayCard[]; tall?: boolean };
function galleryRows(cards: PlayCard[]) {
  const rows: Row[] = [];
  const isHalf = (c: PlayCard) => c.kind === "tool" && !!c.half;
  for (const c of cards) {
    const last = rows[rows.length - 1];
    if (c.kind === "tool" && c.tall) rows.push({ cards: [c], tall: true });
    else if (isHalf(c) && last && last.tall && last.cards.length < 3) last.cards.push(c);
    else if (isHalf(c) && last && !last.tall && last.cards.length < 2 && isHalf(last.cards[0])) last.cards.push(c);
    else rows.push({ cards: [c] });
  }
  return rows;
}

function Card({ card }: { card: PlayCard }) {
  switch (card.kind) {
    case "lab":
      return <LabCard card={card} />;
    case "tool":
      return <ToolCard card={card} />;
    case "stills":
      return <StillsCard card={card} />;
    case "image":
      return (
        <div className="pg-card">
          <img src={card.src} alt={card.alt} style={{ aspectRatio: String(card.ratio) }} draggable={false} />
        </div>
      );
    case "pair":
      return (
        <div className="pg-pair">
          {card.items.map((it) => (
            <div key={it.src} className="pg-card pg-card-half">
              <img src={it.src} alt={it.alt} style={{ aspectRatio: String(it.ratio) }} draggable={false} />
            </div>
          ))}
        </div>
      );
    case "bottle": {
      const stage = (
        <div className="pg-stage" style={card.beside ? { aspectRatio: String(card.beside.ratio) } : undefined}>
          <Suspense fallback={null}>
            <Bottle />
          </Suspense>
        </div>
      );
      if (!card.beside) return <div className="pg-card">{stage}</div>;
      return (
        <div className="pg-pair">
          <div className="pg-card pg-card-half pg-card-bottle">{stage}</div>
          <div className="pg-card pg-card-half">
            <div className="pg-zoom">
              <img
                src={card.beside.src}
                alt={card.beside.alt}
                style={{ aspectRatio: String(card.beside.ratio), transform: card.beside.zoom ? `scale(${card.beside.zoom})` : undefined, transformOrigin: card.beside.origin }}
                draggable={false}
              />
            </div>
          </div>
        </div>
      );
    }
    case "video":
      return <VideoCard card={card} />;
    case "placeholder":
      return (
        <div className="pg-card">
          <div className="pg-soon">Coming soon</div>
        </div>
      );
  }
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const VIDEO = /\.(mp4|webm)$/i;

/** A card's picture: its composed thumbnail, else its cover (a clip plays muted on loop, not under reduced motion), else "coming soon". */
function Pic({ p }: { p: PlayProject }) {
  if (p.thumb) {
    const T = THUMBS[p.thumb];
    return (
      <Suspense fallback={null}>
        <T active />
      </Suspense>
    );
  }
  if (p.cover && VIDEO.test(p.cover.src))
    return (
      <video
        src={p.cover.src}
        poster={p.cover.src.replace(/loop\.(mp4|webm)$/, "poster.jpg")}
        autoPlay={!reduced()}
        muted
        playsInline
        loop
      />
    );
  if (p.cover) return <img src={p.cover.src} alt="" style={{ objectPosition: p.cover.pos }} draggable={false} />;
  return <span className="pgx-soon">Coming soon</span>;
}

/** The project, on its own sheet: Back at the top, the title and story, Previous and Next at the foot; the gallery beside. */
function Detail({ p, onBack, onStep }: { p: PlayProject; onBack: () => void; onStep: (d: 1 | -1) => void }) {
  const galleryRef = useRef<HTMLDivElement>(null);
  const crossRef = useRef<HTMLButtonElement>(null);
  // A new project starts at the top of its gallery.
  useEffect(() => {
    galleryRef.current?.scrollTo({ top: 0 });
    // On desktop the gallery scrolls on its own, beside the column.
    galleryRef.current?.querySelector(".pg-gallery")?.scrollTo({ top: 0 });
  }, [p.slug]);
  useEffect(() => {
    crossRef.current?.focus({ preventScroll: true });
  }, []);
  // Figma 334:5635: on desktop a column on the left (the cross, the tag over the title, the story, Code and Prompt, Previous /
  // Next at its foot) and the gallery beside it (Dvija, 19 Dec); on the phone one page that scrolls, the gallery below.
  return (
    <div ref={galleryRef} className="pg-detail" tabIndex={-1}>
      <div className="pg-top">
        {/* The cross every view uses, at every size (Dvija, 19 Dec). */}
        <CloseX ref={crossRef} inline label="Back to the Playground" onClick={onBack} />
        <nav className="pg-steps" aria-label="Playground projects">
          {/* A swipe sideways on a touch screen does the same. */}
          <button type="button" className="pg-link" onClick={() => onStep(-1)} aria-label="Previous project">
            ←<span className="pg-step-word"> Previous</span>
          </button>
          <button type="button" className="pg-link" onClick={() => onStep(1)} aria-label="Next project">
            <span className="pg-step-word">Next </span>→
          </button>
        </nav>
      </div>
      <header className="pg-head" key={p.slug}>
        <div className="pg-head-title">
          {/* Plain DM Sans, without the Aleo vowels (Dvija, 15 Dec). */}
          <h3 className="pg-name">{p.title}</h3>
          <p className="pg-tag pg-tag-sheet">
            {p.label ?? playCat(p)}
          </p>
        </div>
        <div className="pg-story">
          <p className="pg-body">{p.body}</p>
          {p.copy ? <CopyRows copy={p.copy} /> : null}
        </div>
      </header>
      <div className="pg-gallery" key={`g-${p.slug}`} aria-label={`${p.title}: images`}>
        {galleryRows(p.cards).map((row, i) =>
          row.tall || row.cards.length > 1 || (row.cards[0].kind === "tool" && row.cards[0].half) ? (
            <div key={i} className={row.tall ? "pg-grid2 pg-grid-tall" : "pg-grid2"}>
              {row.cards.map((c, j) => (
                <Card key={j} card={c} />
              ))}
            </div>
          ) : (
            <Card key={i} card={row.cards[0]} />
          ),
        )}
      </div>
    </div>
  );
}

/** How long the sheet takes to slide up or down (playgroundView.css, pg-up / pg-down). */
const SLIDE_MS = 520;

/** The page's bleed past the printed page, as the About and Writing books. */
const BLEED_X = (BOOK_SIZE.w - BOOK_BOARD / 2 - SPREAD_PAGE.w) * DP_PER_UNIT;
const BLEED_Y = ((1.136 - SPREAD_PAGE.h) / 2) * DP_PER_UNIT;

let measure: CanvasRenderingContext2D | null = null;
const ctx = () => (measure ??= document.createElement("canvas").getContext("2d"));

/** One page: the Figma frame, scaled to cover the page (and its bleed) and centred, the overflow cropped. */
function Page({ side, w, h, children }: { side: "left" | "right"; w: number; h: number; children: ReactNode }) {
  const bw = w + BLEED_X;
  const bh = h + 2 * BLEED_Y;
  const k = Math.max(bw / PLAY_FIG.w, bh / PLAY_FIG.h);
  const page: CSSProperties = { top: -BLEED_Y, width: bw, height: bh, ...(side === "left" ? { left: -BLEED_X } : null) };
  const fig: CSSProperties = {
    width: PLAY_FIG.w,
    height: PLAY_FIG.h,
    // The right page hangs from the page's top, so the header keeps its 32 px (Dvija, 16 Dec); the crop falls at the foot.
    transform: `translate(${(bw - PLAY_FIG.w * k) / 2}px, ${side === "right" ? 0 : (bh - PLAY_FIG.h * k) / 2}px) scale(${k})`,
  };
  return (
    <div className={`pgx-page pgx-${side}`} style={page}>
      <div className="pgx-fig" style={fig}>
        {children}
      </div>
    </div>
  );
}

/** Re-renders once the right page's fonts have loaded, so the titles wrap as the page-turn copy wraps them. */
function useFontsTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void Promise.all(PLAY_FONTS.map((f) => document.fonts?.load(f))).then(() => live && setTick((n) => n + 1));
    return () => {
      live = false;
    };
  }, []);
  return tick;
}

/** The toggle (Dvija, 18 Dec): one button, no icon, that reads the list shown and swaps to the other when pressed. */
/** The header: one row of chips, All, the types and Tools, scrolling sideways when it does not fit (Dvija, 19 Dec: no toggle). */
function Head({ filter, onChange }: { filter: PlayFilter; onChange: (f: PlayFilter) => void }) {
  const tick = useFontsTick();
  const head = useMemo(() => {
    void tick;
    const g = ctx();
    return g ? layoutPlayHead(g, filter) : null;
  }, [filter, tick]);
  return (
    <div className="pgx-head" style={{ padding: PLAY_HEAD.pad }}>
      {head ? (
        <div className="pgx-chips" role="group" aria-label="Filter by type">
          {head.chips.map((c) => (
            <button
              key={c.label}
              type="button"
              className="pgx-chip"
              aria-pressed={c.on}
              onClick={() => onChange({ chip: c.label === "All" ? null : (c.label as PlayPick) })}
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The grid: each card at the place layoutPlayGrid gives it, scrolling under the header. A click opens the project. */
function Grid({ list, onOpen }: { list: PlayProject[]; onOpen: (i: number) => void }) {
  const tick = useFontsTick();
  const lay = useMemo(() => {
    void tick;
    const g = ctx();
    return g ? layoutPlayGrid(g, list) : null;
  }, [list, tick]);
  if (!lay) return null;
  return (
    <ul className="pgx-grid" style={{ height: lay.height - PLAY_HEAD.h }}>
      {lay.cells.map((c) => (
        <li key={c.p.slug} className="pgx-cell" data-wide={c.wide || undefined} style={{ left: c.x, top: c.y - PLAY_HEAD.h, width: c.w }}>
          {/* A wide card may be placed after the narrow ones that follow it (layoutPlayGrid): true it by its place in the list. */}
          <button type="button" className="pgx-item" onClick={() => onOpen(list.indexOf(c.p))}>
            <span className="pgx-pic" style={{ height: c.h }} data-soon={c.p.placeholder || undefined}>
              <Pic p={c.p} />
            </span>
            <span className="pgx-title" style={{ marginTop: PLAY_GRID.titleGap }}>
              {c.lines.map((l, j) => (
                <span key={j} className="pgx-line">
                  {l}
                  {c.cat.line === j ? <span className="pgx-cat" style={{ left: c.cat.x }}>{playCat(c.p)}</span> : null}
                </span>
              ))}
              {c.cat.line === c.lines.length ? (
                <span className="pgx-line">
                  <span className="pgx-cat" style={{ left: 0 }}>{playCat(c.p)}</span>
                </span>
              ) : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * The phone's grid, laid out as the desk's (layoutPlayGrid; Dvija, 19 Dec): two columns, each card at its own shape into the shorter
 * column, and a wide card across both once the columns are even. Heights are counted in column widths (a card is 1 / its ratio, plus
 * its title), so the balance holds at any phone width; the columns themselves are plain flex, no absolute places.
 */
type PhoneBlock = { kind: "cols"; cols: [PlayProject[], PlayProject[]] } | { kind: "wide"; p: PlayProject };
const PHONE_TITLE = 0.42; // a title line and the gaps around it, in column widths (about 68 px on a 162 px column)
function phoneGrid(list: PlayProject[]): PhoneBlock[] {
  const blocks: PhoneBlock[] = [];
  let cols: [PlayProject[], PlayProject[]] = [[], []];
  let h = [0, 0];
  const even = () => Math.abs(h[0] - h[1]) < 0.3;
  const flush = () => {
    if (cols[0].length || cols[1].length) blocks.push({ kind: "cols", cols });
    cols = [[], []];
    h = [0, 0];
  };
  const placeWide = (p: PlayProject) => {
    flush();
    blocks.push({ kind: "wide", p });
  };
  const waiting: PlayProject[] = [];
  for (const p of list) {
    if (playWide(p)) {
      if (even() && !waiting.length) placeWide(p);
      else waiting.push(p);
      continue;
    }
    const c = h[0] <= h[1] ? 0 : 1;
    cols[c].push(p);
    h[c] += 1 / playRatioOf(p) + PHONE_TITLE;
    while (waiting.length && even()) placeWide(waiting.shift()!);
  }
  for (const p of waiting) placeWide(p);
  flush();
  return blocks;
}

function PhoneCard({ p, onOpen }: { p: PlayProject; onOpen: () => void }) {
  return (
    <button type="button" className="pgx-item" onClick={onOpen}>
      <span className="pgx-pic" style={{ aspectRatio: String(playRatioOf(p)) }} data-soon={p.placeholder || undefined}>
        <Pic p={p} />
      </span>
      <span className="pgx-title pgx-title-row">
        <span>{p.title}</span>
        <span className="pgx-cat-inline">{playCat(p)}</span>
      </span>
    </button>
  );
}

function PhoneList({ list, onOpen }: { list: PlayProject[]; onOpen: (i: number) => void }) {
  const blocks = useMemo(() => phoneGrid(list), [list]);
  return (
    <ul className="pgx-plist">
      {blocks.map((b, k) =>
        b.kind === "wide" ? (
          <li key={b.p.slug} className="pgx-pwide">
            <PhoneCard p={b.p} onOpen={() => onOpen(list.indexOf(b.p))} />
          </li>
        ) : (
          <li key={`cols-${k}`} className="pgx-pcols">
            {b.cols.map((col, c) => (
              <ul key={c} className="pgx-pcol">
                {col.map((p) => (
                  <li key={p.slug}>
                    <PhoneCard p={p} onOpen={() => onOpen(list.indexOf(p))} />
                  </li>
                ))}
              </ul>
            ))}
          </li>
        ),
      )}
    </ul>
  );
}

export default function PlaygroundView({ dispatch, frame }: ViewProps) {
  const readyRef = useViewReady<HTMLDivElement>("playground");
  const narrow = useNarrow();
  const [filter, setFilter] = useState<PlayFilter>({ chip: null });
  const list = useMemo(() => playFiltered(filter), [filter]);
  const N = list.length;
  /** The project open on its sheet (its place in the filtered list), or null; `leaving` while the sheet slides back down. */
  const [open, setOpen] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef(0);
  const scroll = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number; top: boolean } | null>(null);

  const back = () => {
    if (open === null || leaving) return;
    if (reduced()) return setOpen(null);
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => {
      setOpen(null);
      setLeaving(false);
    }, SLIDE_MS);
  };
  const step = (d: 1 | -1) => setOpen((i) => (i === null ? i : (i + d + N) % N));
  const pick = (f: PlayFilter) => {
    setFilter(f);
    scroll.current?.scrollTo({ top: 0 });
  };
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  // While the sheet is up, Esc slides it down and the arrow keys step through projects, ahead of the desk's own keys
  // (Esc closing the book, the arrows turning its pages).
  const keys = useRef({ back, step });
  keys.current = { back, step };
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // In the by-hand copy box, Esc closes that box first (CopyRows).
        if (e.target instanceof Element && e.target.closest(".pg-copy-manual")) return;
        // With the live footer's note open, Esc closes the note (its own handler), not the sheet, so a draft is not lost (QA, 15 Dec).
        if (document.querySelector('.cf-note[aria-hidden="false"]')) return;
        // With a stamp in hand in the live Stamp tool, Esc puts the stamp back in its holder (its own handler), not the sheet.
        if (document.querySelector(".stp-holder[data-holding]")) return;
        e.stopImmediatePropagation();
        keys.current.back();
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const t = e.target;
        if (t instanceof Element && t.closest("input, textarea, [contenteditable], [role=\"slider\"]")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        keys.current.step(e.key === "ArrowRight" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const box = useMemo(() => {
    const d = spreadDesk();
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) };
  }, [frame]);

  const sheet =
    open !== null && list[open]
      ? createPortal(
          <div
            className="pg-sheet-up"
            data-leaving={leaving || undefined}
            role="dialog"
            aria-modal="true"
            aria-label={list[open].title}
            // Touch (Dvija, 18 Dec): a swipe sideways moves between projects, a pull down from the top goes back to the grid.
            onPointerDown={(e) => {
              swipe.current = e.pointerType === "mouse" ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, top: e.currentTarget.scrollTop <= 0 };
            }}
            onPointerUp={(e) => {
              const s0 = swipe.current;
              swipe.current = null;
              if (!s0 || s0.id !== e.pointerId) return;
              const dx = e.clientX - s0.x;
              const dy = e.clientY - s0.y;
              if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
              else if (s0.top && dy > 90 && dy > 1.5 * Math.abs(dx)) back();
            }}
            onPointerCancel={() => {
              swipe.current = null;
            }}
          >
            <Detail p={list[open]} onBack={back} onStep={step} />
          </div>,
          // On a phone, beside the page sheets in the desk's leaning layer, under its nav (which stays up there; Dvija's screen, 18 Dec).
          (narrow && document.querySelector<HTMLElement>(".desk-lean")) || document.body,
        )
      : null;

  if (narrow) {
    return (
      <PhoneSheet label="Playground" className="pg-phone" onBack={() => dispatch({ type: "back" })} onStep={(d) => dispatch({ type: d > 0 ? "nextSection" : "prevSection" })}>
        {/* Dvija's phone screens (18 Dec): the right page only, its filters and the cards, edge to edge; the toggle in the top bar. */}
        <div className="pgx-phone">
          <h2 className="pg-sr">Playground</h2>
          <Head filter={filter} onChange={pick} />
          <PhoneList list={list} onOpen={setOpen} />
        </div>
        {sheet}
      </PhoneSheet>
    );
  }

  const boxStyle: CSSProperties = {
    left: box.r.left,
    top: box.r.top,
    width: box.r.width,
    height: box.r.height,
    transform: `rotate(${box.r.rotDeg}deg)`,
  };
  const innerStyle: CSSProperties = { width: box.d.w, height: box.d.h, transform: `scale(${frame.scale})` };
  const pw = box.d.w / 2;

  return (
    <>
      <div ref={readyRef} className="pgx-box" data-blocks-scene style={boxStyle} role="region" aria-label="Playground" inert={open !== null ? true : undefined}>
        <div className="pgx-inner" style={innerStyle}>
          <Page side="left" w={pw} h={box.d.h}>
            <img className="pgx-art" src={PLAY_LEFT_SRC} alt="" draggable={false} />
            <SpreadTitle which="playground" />
          </Page>
          <Page side="right" w={pw} h={box.d.h}>
            <h2 className="pg-sr">Playground</h2>
            <Head filter={filter} onChange={pick} />
            <div ref={scroll} className="pgx-scroll" style={{ top: PLAY_HEAD.h }} tabIndex={-1}>
              <Grid list={list} onOpen={setOpen} />
            </div>
            <p className="pg-sr" aria-live="polite">
              {N === 1 ? "1 project" : `${N} projects`}
            </p>
          </Page>
        </div>
      </div>
      <Crease frame={frame} pageKey="section:playground" className="pgx-crease" />
      {sheet}
    </>
  );
}
