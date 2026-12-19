import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BOOK_POSE, spreadDesk } from "../bookPose.ts";
import { spreadRect, type Frame } from "../deskSpace.ts";
import type { DeskAction } from "../deskState.ts";
import { flipState } from "../flip.ts";
import { PAGE_H_DP, heroContentFor, type HeroContent } from "../scene/caseHeroArt.ts";
import { rowBySlug } from "../workIndex.ts";
import { externalCaseOf } from "../caseStudy/externalCases.ts";
import PhoneSheet from "./PhoneSheet.tsx";
import { caseExit } from "./caseExit.ts";
import { useNarrow } from "./useNarrow.ts";
import SpreadView, { SpreadSheet } from "./spread/SpreadView.tsx";
import { caseUrl, hasSpread } from "./spread/spreadContent.ts";
import "./projectSpread.css";

/**
 * A Work project's own spread, after the index turns its page to it. The pages themselves (the hero image on the left, the tag,
 * title and short description on the right) are drawn on the 3D book (scene/caseHeroArt), exactly as for the case study's hero;
 * this view adds what has to be real HTML: a "Read the case study" button at the lower right of the right-hand page (to the left of
 * the page-turn corner), the same words for screen readers, and scrolling down (wheel or a swipe up) as the other way in.
 * Below 700 px the spread is a sheet instead: image, text, button.
 */

const LABEL = "Read the case study";
/** The printed pages run this far past the nominal spread rectangle each side (see WorkSpread's PAGE_BLEED). */
const PAGE_BLEED = 0.0295;
/** Scroll input is ignored for this long after the spread appears, so the wheel's own momentum cannot carry straight on into the case. */
const SETTLE_MS = 600;

/** The project's words and art, once they have loaded. */
function useContent(slug: string): HeroContent | null {
  const [c, setC] = useState<{ slug: string; v: HeroContent | null } | null>(null);
  useEffect(() => {
    let live = true;
    void heroContentFor(slug).then((v) => live && setC({ slug, v }));
    return () => {
      live = false;
    };
  }, [slug]);
  return c?.slug === slug ? c.v : null;
}

/** Scrolling down (a wheel, or a swipe up) opens the case study. */
function useScrollOpen(open: () => void, narrow: boolean) {
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const born = performance.now();
    const ready = () => performance.now() - born > SETTLE_MS && !flipState.on;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !ready() || e.deltaY < 8 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      // A sheet whose text runs past its height scrolls itself first.
      const body = document.querySelector<HTMLElement>(".pj-sheet .ps-body");
      if (narrow && body && body.scrollHeight > body.clientHeight + 2 && body.scrollTop + body.clientHeight < body.scrollHeight - 2) return;
      openRef.current();
    };
    let t0: { x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const onEnd = (e: TouchEvent) => {
      const s = t0;
      t0 = null;
      const t = e.changedTouches[0];
      if (!s || !t || !ready()) return;
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (dy > -56 || Math.abs(dx) > Math.abs(dy) * 0.6) return;
      const body = document.querySelector<HTMLElement>(".pj-sheet .ps-body");
      if (narrow && body && body.scrollHeight > body.clientHeight + 2 && body.scrollTop + body.clientHeight < body.scrollHeight - 2) return;
      openRef.current();
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [narrow]);
}

/** The button of a project whose case study is on another site: a plain link, opened in a new tab. */
function ExternalButton({ title, url, label, sheet }: { title: string; url: string; label: string; sheet?: boolean }) {
  return (
    <a className={sheet ? "pj-read pj-read-sheet" : "pj-read"} data-blocks-scene href={url} target="_blank" rel="noreferrer" aria-label={`${label} (opens in a new tab): ${title}`}>
      {label} <span aria-hidden>{"↗"}</span>
    </a>
  );
}

function ReadButton({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <button type="button" className="pj-read" data-blocks-scene aria-label={`${LABEL}: ${title}`} onClick={onClick}>
      {LABEL} <span aria-hidden>{"↗"}</span>
    </button>
  );
}

export default function ProjectSpread({ slug, frame, dispatch }: { slug: string; frame: Frame; dispatch: (a: DeskAction) => void }) {
  const row = rowBySlug(slug);
  const narrow = useNarrow();
  const content = useContent(slug);
  const external = externalCaseOf(slug);
  const open = () => dispatch({ type: "openCase", slug });
  // Scrolling down opens the case study only where there is one here.
  useScrollOpen(external ? () => {} : open, narrow);
  const box = useMemo(() => {
    const d = spreadDesk();
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) };
  }, [frame]);
  if (!row) return null;
  const title = content?.title ?? row.title;

  // The four project spreads (Figma, 10 Dec): one shared right page, each its own left page; the phone gets a sheet of the same.
  if (hasSpread(slug)) {
    const url = caseUrl(slug);
    if (narrow) {
      return (
        <PhoneSheet label={title} className="pj-sheet pj-spread" backLabel="Work" onBack={() => dispatch({ type: "openSection", section: "work" })}>
          <SpreadSheet slug={slug} title={title} caseUrl={url} onOpenCase={open} />
        </PhoneSheet>
      );
    }
  }
  if (narrow) {
    const img = content ? ({ "--bg": content.heroBg || "var(--white-56)", aspectRatio: `${1 / content.aspect}` } as CSSProperties) : undefined;
    return (
      <PhoneSheet label={title} className="pj-sheet" backLabel="Work" onBack={() => dispatch({ type: "openSection", section: "work" })}>
        {content ? (
          <div className="pj-img" style={img}>
            <img src={content.heroSrc} alt="" style={content.heroClip ? { clipPath: content.heroClip } : undefined} />
          </div>
        ) : null}
        <p className="pj-meta">
          <span className="pj-pill">{row.tag}</span>
          {content?.year ? <span className="pj-year">{content.year}</span> : null}
        </p>
        <h2 className="pj-title">{title}</h2>
        {content?.lede ? <p className="pj-lede">{content.lede}</p> : null}
        {external ? (
          <ExternalButton title={title} url={external.url} label={external.label} sheet />
        ) : (
          <button type="button" className="pj-read pj-read-sheet" aria-label={`${LABEL}: ${title}`} onClick={open}>
            {LABEL} <span aria-hidden>{"↗"}</span>
          </button>
        )}
      </PhoneSheet>
    );
  }

  const bleed = PAGE_BLEED * box.r.width;
  const boxStyle: CSSProperties = {
    left: box.r.left - bleed,
    top: box.r.top,
    width: box.r.width + 2 * bleed,
    height: box.r.height,
    transform: `rotate(${box.r.rotDeg}deg)`,
  };
  const innerStyle: CSSProperties = { width: box.d.w * (1 + 2 * PAGE_BLEED), height: box.d.h, transform: `scale(${frame.scale})` };
  const returning = performance.now() - caseExit.at < 2000;
  return (
    <div className={returning ? "pj-box pj-box-return" : "pj-box"} style={boxStyle} role="region" aria-label={title}>
      <div className="pj-inner" style={innerStyle}>
        <div className="pj-sr">
          <h2>{title}</h2>
          <p>{row.tag}</p>
          {content?.lede ? <p>{content.lede}</p> : null}
        </div>
        {hasSpread(slug) ? (
          <SpreadView slug={slug} width={innerStyle.width as number} height={PAGE_H_DP + 2} top={-(PAGE_H_DP - box.d.h) / 2 - 1} title={title} caseUrl={caseUrl(slug)} onOpenCase={open} />
        ) : external ? (
          <ExternalButton title={title} url={external.url} label={external.label} />
        ) : (
          <ReadButton title={title} onClick={open} />
        )}
      </div>
    </div>
  );
}
