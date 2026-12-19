import { useEffect, useRef, useState } from "react";
import { CaseStudy } from "../caseStudy/CaseStudy";
import { PROJECTS } from "../caseStudy/projects";
import { sectionsFor } from "../caseStudy/caseStudySections";
import { caseTheme } from "../caseStudy/caseTheme";
import { rowBySlug } from "../workIndex.ts";
import { heroRect, keepRect } from "../scene/liftState.ts";
import type { ViewProps } from "../views.ts";
import { caseExit, EXIT_MS, type LeaveOptions } from "./caseExit.ts";
import "./caseReader.css";
import CloseX from "../CloseX.tsx";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The deployed case study, full window over the desk, laid out exactly as the live page is (CaseStudy plus the project's own
 * sections; nothing restyled). Only the hero's own art is hidden: its box is the slot the 3D book shrinks into, tilted, and the
 * page measures it (heroRect) and the column it scrolls in (keepRect) every frame so the book scrolls with the page and is never
 * drawn over the rail or the sticky bar. Clicking the hero, or Back, grows the book back into the open spread. Links to other
 * case studies open them in place.
 */
export default function CaseReader({ view, dispatch }: ViewProps) {
  const slug = view.kind === "case" ? view.slug : "";
  const project = PROJECTS.find((p) => p.slug === slug);
  const wrap = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Tell the 3D book where the hero slot is and where it may be drawn, as the page lays out, loads and scrolls.
  useEffect(() => {
    const root = wrap.current;
    if (!root) return;
    let raf = 0;
    const measure = () => {
      const hero = root.querySelector<HTMLElement>('[data-ui="Hero"]');
      const sc = root.querySelector<HTMLElement>("[data-cs-scroller]");
      if (hero) {
        const r = hero.getBoundingClientRect();
        Object.assign(heroRect, { x: r.left, y: r.top, w: r.width, h: r.height });
        // On a phone the hero slot starts right under the top edge, where "← Back" sits over it: the book is fitted below that button
        // (shrunk from the top, not cropped), with a margin.
        const back = root.querySelector<HTMLElement>(".tt-case-back");
        if (back && window.innerWidth < 700) {
          const minTop = back.getBoundingClientRect().bottom + 12;
          if (r.top < minTop) Object.assign(heroRect, { y: minTop, h: r.height - (minTop - r.top) });
        }
      }
      if (sc) {
        const r = sc.getBoundingClientRect();
        let top = r.top;
        // On a phone the section bar sticks under the top edge once the hero has gone: the book stays clear of it.
        const bar = sc.querySelector<HTMLElement>('[data-ui="Top app bar"]');
        if (bar && getComputedStyle(bar).display !== "none") {
          const b = bar.getBoundingClientRect();
          if (b.top <= r.top + 1) top = Math.max(top, b.bottom);
        }
        Object.assign(keepRect, { x0: r.left, y0: top, x1: r.right, y1: r.bottom, on: true });
      }
      raf = requestAnimationFrame(measure);
    };
    measure();
    return () => {
      cancelAnimationFrame(raf);
      Object.assign(heroRect, { x: 0, y: 0, w: 0, h: 0 });
      keepRect.on = false;
    };
  }, [slug]);

  /** Scrolls the page back to the top (smoothly unless reduced motion), then resolves. */
  const toTop = () =>
    new Promise<void>((done) => {
      const sc = wrap.current?.querySelector<HTMLElement>("[data-cs-scroller]");
      if (!sc || sc.scrollTop < 2) return done();
      if (reducedMotion()) return done();
      sc.scrollTo({ top: 0, behavior: "smooth" });
      const t0 = performance.now();
      const tick = () => (sc.scrollTop < 2 || performance.now() - t0 > 900 ? done() : requestAnimationFrame(tick));
      tick();
    });

  /** Back: scroll to the top, fade the page out (the mirror of its entrance), then hand over to the book (or to `then`, for Esc and the browser's Back). */
  const leave = (o?: LeaveOptions) => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    const done = () => (o?.then ? o.then() : dispatch({ type: "back" }));
    void (o?.scroll === false ? Promise.resolve() : toTop()).then(() => {
      caseExit.at = performance.now();
      if (reducedMotion()) return done();
      setLeaving(true);
      timer.current = window.setTimeout(done, EXIT_MS);
    });
  };
  // A different case opened in place (a link inside the page, or the browser's Back between cases) starts a fresh, visible page.
  useEffect(() => {
    leavingRef.current = false;
    window.clearTimeout(timer.current);
    setLeaving(false);
  }, [slug]);
  // Esc and the browser's Back leave through here too, so they fade out like the Back button does.
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    caseExit.leave = (o) => leaveRef.current(o);
    return () => {
      caseExit.leave = null;
    };
  }, []);

  if (!project) return null;
  return (
    <div
      ref={wrap}
      className={leaving ? "tt-case tt-case-out" : "tt-case"}
      style={caseTheme(slug)}
      role="main"
      data-blocks-scene
      onClickCapture={(e) => {
        // The page's own cards link to /projects/<slug>; keep the visitor on the desk instead.
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/projects/"]');
        if (!a) return;
        const to = a.getAttribute("href")?.split("/")[2] ?? "";
        if (rowBySlug(to)?.available && PROJECTS.some((p) => p.slug === to)) {
          e.preventDefault();
          e.stopPropagation();
          if (to !== slug) dispatch({ type: "openCase", slug: to });
        }
      }}
      onClick={(e) => {
        // The book fills the hero slot: clicking it grows it back into the open spread.
        if ((e.target as HTMLElement).closest('[data-ui="Hero"]')) leave();
      }}
    >
      {/* The way back to the book (Dvija, 18 Dec): the cross every view uses, plain here since the case study's chrome has no glass. */}
      <CloseX label="Back to the book" plain onClick={() => leave()} />
      <CaseStudy key={slug} project={project} sections={sectionsFor(slug)} />
    </div>
  );
}
