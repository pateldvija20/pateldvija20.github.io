import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { toDesk, type Frame } from "../deskSpace.ts";
import { overScene } from "../sceneHit.ts";
import type { DeskAction, DeskView } from "../deskState.ts";
import Mats from "./Mats.tsx";
import { opening, subscribeOpening } from "../opening/openingStore.ts";
import { SHADOW_THROW } from "../opening/openingPlan.ts";
import { RESUME_BOX } from "../figmaLayout.ts";
import { RESUME_RECT, RISE_MS, resumeRectFor, resumeRisen } from "./resumeSheet.ts";
import { useDeskLayout } from "../deskLayout.ts";
import { carried } from "../layoutMove.ts";

export { RESUME_RECT, RISE_MS };

/**
 * The 2D layer of the desk: the two mats (Mats.tsx, an HTML layer beneath this SVG), and the Resume sheet.
 * Everything here is drawn in desk px (1500 x 1000) inside a group that maps it onto the window with the shared Frame.
 *
 * Shapes are traced from sketch 01 (docs/desk-portfolio/refs/01-scene1-sketch.webp). In that image the desk
 * border spans (312,235) to (1690,1150), so `sk()` converts sketch px to desk px.
 */

const PAGE_SRC = "/assets/resume/page-1.png";
const RISE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const CSS = `
.flat-resume { cursor: pointer; outline: none; }
.flat-resume:focus-visible { outline: none; }
.flat-resume .lift { transition: transform 150ms ease; pointer-events: none; }
.flat-resume:hover .lift, .flat-resume:focus-visible .lift { transform: translateY(-6px); }
.flat-resume:focus-visible .ring { opacity: 1; }
.flat-resume .ring { opacity: 0; transition: opacity 150ms ease; }
.flat-resume[aria-disabled="true"] { cursor: default; pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  .flat-resume .lift, .flat-resume .ring { transition: none; }
}
`;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** CSS transform (desk px, origin at the desk's top left) that puts a sheet centred on a rect. */
const place = (r: { x: number; y: number; rot: number }, k = 1) => `translate(${r.x}px, ${r.y}px) rotate(${r.rot}deg) scale(${k})`;

/** The real résumé page with a soft paper shadow, centred on (0, 0). `up` grows the shadow as the sheet rises. */
function Sheet({ up, animate }: { up: boolean; animate: boolean }) {
  const { w, h } = RESUME_RECT;
  const ease = animate ? `${RISE_MS}ms ${RISE_EASE}` : "0ms";
  return (
    <g>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={RESUME_BOX.radius}
        fill="#0B0B0B"
        filter="url(#flat-paper-blur)"
        style={{
          opacity: up ? 0.28 : 0.13,
          transform: up ? "translate(8px, 24px)" : "translate(1px, 3px)",
          transition: `opacity ${ease}, transform ${ease}`,
        }}
      />
      <image href={PAGE_SRC} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="none" clipPath="url(#flat-page-clip)" />
    </g>
  );
}

export default function FlatDesk({
  frame,
  view,
  dispatch,
}: {
  frame: Frame;
  view: DeskView;
  dispatch: (a: DeskAction) => void;
}) {
  // The sheet stays drawn in every view but only answers while the desk or a waiting book is showing. While a book is open the sheet
  // peeking out under it is only desk dressing: clicking beside the book should not pull the résumé up (Dvija, 10 Dec).
  // The résumé opens the same way at every size (Dvija, 18 Dec), tablets and phones included; it rises to the middle of the window there.
  const layout = useDeskLayout();
  const live = view.kind === "desk" || view.kind === "focus";
  const open = () => {
    if (live) dispatch({ type: "openResume" });
  };
  // A click that lands where the 3D book or the cup is drawn belongs to that object, not to the sheet behind it.
  const onClick = (e: MouseEvent) => {
    const canvas = document.querySelector<HTMLElement>(".desk-canvas");
    if (canvas && canvas.style.pointerEvents === "auto") return; // the scene says one of its objects is hovered
    const p = toDesk(frame, e.clientX, e.clientY);
    if (overScene(p.x, p.y)) return;
    open();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  };

  // The rise. `up` is the target pose. `lifted` keeps a copy of the sheet above the 3D scene (so it can come up over the
  // book and the cup) until it has settled back down; then the copy under the book takes over again.
  const up = view.kind === "resume";
  const [lifted, setLifted] = useState(up);
  const timer = useRef<number | undefined>(undefined);
  const [mounted, setMounted] = useState(false); // false on the first paint: opening straight on /resume has nothing to rise from
  useEffect(() => setMounted(true), []);
  useLayoutEffect(() => {
    window.clearTimeout(timer.current);
    if (up) setLifted(true);
    else if (reduced()) setLifted(false);
    else timer.current = window.setTimeout(() => setLifted(false), RISE_MS + 40);
    return () => window.clearTimeout(timer.current);
  }, [up]);
  const animate = mounted && !reduced();

  const sheet = resumeRectFor(layout);

  // Where the sheet is drawn: its rest place, or part-way between the desk's and the tablet's while the window is between the two shapes
  // (layoutMove.ts). Worked out on each render; a resize re-renders this (the frame changes).
  const drawn = carried("resume", resumeRectFor);
  const risen = resumeRisen(frame);

  // The opening ("set down on the desk", opening/openingPlan.ts) moves two things here, straight on their elements every change, with no
  // re-render: the two mats slide in (each its own layer, the cutting mat a beat behind the linen one), and the résumé (the sheet) comes down from a little above with a landing shadow.
  const linenEl = useRef<HTMLDivElement>(null);
  const cutEl = useRef<HTMLDivElement>(null);
  const resumeEl = useRef<SVGGElement>(null);
  const shadowEl = useRef<SVGGElement>(null);
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const cx = sheet.x;
  const cy = sheet.y;
  useLayoutEffect(() => {
    const apply = () => {
      const { mats, matsCut, resume: r } = opening.state;
      const k = frameRef.current.scale;
      for (const [el, m] of [[linenEl.current, mats], [cutEl.current, matsCut]] as const) {
        if (!el) continue;
        el.style.opacity = m.alpha >= 1 ? "" : String(m.alpha);
        el.style.transform = m.dx === 0 && m.dy === 0 && m.rot === 0 ? "" : `translate(${m.dx * k}px, ${m.dy * k}px) rotate(${m.rot}deg)`;
      }
      const el = resumeEl.current;
      if (el) {
        el.style.opacity = r.alpha >= 1 ? "" : String(r.alpha);
        el.style.transform = r.scale === 1 ? "" : `translate(${cx}px, ${cy}px) scale(${r.scale}) translate(${-cx}px, ${-cy}px)`;
      }
      const sh = shadowEl.current;
      if (sh) {
        sh.style.opacity = String(r.shadowAlpha);
        sh.style.visibility = r.shadowAlpha > 0.002 ? "visible" : "hidden";
        // Held up the shadow is wide and thrown to the side; it comes in under the sheet as the sheet lands.
        sh.style.transform = `translate(${cx + SHADOW_THROW.dx * r.shadowThrow}px, ${cy + SHADOW_THROW.dy * r.shadowThrow}px) scale(${r.shadowSpread}) translate(${-cx}px, ${-cy}px)`;
      }
    };
    apply();
    return subscribeOpening(apply);
  }, [cx, cy]);

  return (
    <>
      <Mats frame={frame} layout={layout} linenRef={linenEl} cutRef={cutEl} />
      <svg width="100%" height="100%" fill="none" style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none" }}>
        <style>{CSS}</style>
        <defs>
          <clipPath id="flat-page-clip">
            <rect x={-sheet.w / 2} y={-sheet.h / 2} width={sheet.w} height={sheet.h} rx={RESUME_BOX.radius} />
          </clipPath>
          <filter id="flat-paper-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={9} />
          </filter>
        </defs>

        <g transform={`translate(${frame.ox} ${frame.oy}) scale(${frame.scale})`}>
          {/* Resume: the sheet is the hit area */}
          <g
            className="flat-resume"
            data-hit="resume"
            role="button"
            aria-label="Open the résumé"
            aria-disabled={live ? undefined : true}
            tabIndex={live ? 0 : -1}
            style={{ pointerEvents: live ? "auto" : "none" }}
            onClick={onClick}
            onKeyDown={onKey}
          >
            {/* Static hit shapes: they stay put while the drawn sheet lifts, so the hover cannot flicker at the lower edge. */}
            <g fill="transparent" stroke="none" pointerEvents="all">
              <g transform={`translate(${sheet.x} ${sheet.y}) rotate(${sheet.rot})`}>
                <rect x={-sheet.w / 2} y={-sheet.h / 2 - 6} width={sheet.w} height={sheet.h + 6} />
              </g>
            </g>
            {/* Only while the opening sets the résumé down: a soft shadow on the desk under the sheet, wide while it is held up. */}
            <g ref={shadowEl} fill="#0B0B0B" stroke="none" filter="url(#flat-paper-blur)" style={{ opacity: 0, visibility: "hidden" }} pointerEvents="none">
              <rect transform={`translate(${sheet.x} ${sheet.y}) rotate(${sheet.rot})`} x={-sheet.w / 2} y={-sheet.h / 2} width={sheet.w} height={sheet.h} rx={RESUME_BOX.radius} />
            </g>
            <g ref={resumeEl}>
            <g className="lift">
              {/* the real page, lying tilted behind the book (hidden while the raised copy is on screen) */}
              <g visibility={lifted ? "hidden" : "visible"} style={{ transform: place(drawn, drawn.scale) }}>
                <Sheet up={false} animate={false} />
              </g>

            </g>
            </g>
            {/* focus ring (keyboard) */}
            <g className="ring" pointerEvents="none" fill="none" stroke="#E2E4E6" strokeWidth={2} strokeDasharray="8 6">
              <g transform={`translate(${sheet.x} ${sheet.y}) rotate(${sheet.rot})`}>
                <rect x={-sheet.w / 2 - 10} y={-sheet.h / 2 - 12} width={sheet.w + 20} height={sheet.h + 24} rx={12} />
              </g>
            </g>
          </g>
        </g>
      </svg>

      {/* The raised copy of the sheet, above the 3D scene. It is only visible while rising, risen or settling back. */}
      <svg
        aria-hidden
        width="100%"
        height="100%"
        fill="none"
        style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none", zIndex: 5, visibility: lifted ? "visible" : "hidden" }}
      >
        <g transform={`translate(${frame.ox} ${frame.oy}) scale(${frame.scale})`}>
          <g
            style={{
              transform: up ? place(risen, risen.h / RESUME_RECT.h) : place(drawn, drawn.scale),
              transition: animate ? `transform ${RISE_MS}ms ${RISE_EASE}` : "none",
            }}
          >
            <Sheet up={up} animate={animate} />
          </g>
        </g>
      </svg>
    </>
  );
}
