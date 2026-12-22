import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BOOK_BOARD, BOOK_POSE, BOOK_SIZE, SPREAD_PAGE, spreadDesk } from "../bookPose.ts";
import { DP_PER_UNIT, spreadRect } from "../deskSpace.ts";
import type { ViewProps } from "../views.ts";
import PhoneSheet from "./PhoneSheet.tsx";
import { useNarrow } from "./useNarrow.ts";
import { WRITING_PAGE_SRC } from "./writingArt.ts";
import { WRITING, type WritingEntry } from "./writingCopy.ts";
import "./writingSpread.css";
import SpreadTitle from "./SpreadTitle.tsx";
import Crease from "./Crease.tsx";
import { useViewReady } from "../viewReady.ts";

/**
 * The Writing book, open (Dvija, 16 Dec). The left page is the Figma "Writing thumbnail" (262:45433), as Figma renders it. The right page is the "index page" (269:45600): the list of pieces, dark on the
 * light desk and paper-white on the dark one (against the theme, 16 Dec). Both pages are authored in Figma px (FIG_W x FIG_H) and scaled to cover
 * a page, so every position is the file's own. Below 700 px it is the art as a banner over the list, inside a PhoneSheet.
 */

const FIG_W = 1238.5;
const FIG_H = 1601.16;

/**
 * The spread's box sits a little inside the printed 3D pages (bookPose.ts SPREAD_PAGE), which left a white rim round the art.
 * Each page runs past the box to the printed page's edge: outward by the width difference, up and down by half the height
 * difference (the printed page is 0.913 x 1.136). The spine side stays put.
 */
const BLEED_X = (BOOK_SIZE.w - BOOK_BOARD / 2 - SPREAD_PAGE.w) * DP_PER_UNIT;
const BLEED_Y = ((1.136 - SPREAD_PAGE.h) / 2) * DP_PER_UNIT;

/** The art: Figma's own render of the frame (grain included), the same image the book's page and the turning leaf draw (writingArt.ts),
 *  so the page never changes when the live spread takes over from them. CSS blending of the shape could not match Figma's. */
function Art() {
  return (
    <div className="wr-art">
      <img className="wr-art-img" src={WRITING_PAGE_SRC} alt="" draggable={false} />
      <SpreadTitle which="writing" />
    </div>
  );
}

function Row({ entry }: { entry: WritingEntry }) {
  // Not written yet (Dvija, 21 Dec): the row still takes a click, and says so in a small bubble that pops up and fades by itself.
  const [soon, setSoon] = useState(0);
  const inner = (
    <>
      <span className="wr-kind">{entry.kind}</span>
      <span className="wr-title">{entry.title}</span>
    </>
  );
  return (
    <li className="wr-row">
      {entry.href ? (
        <a className="wr-link" data-cursor-keep href={entry.href} target="_blank" rel="noreferrer" aria-label={`${entry.title} (opens in a new tab)`}>
          {inner}
        </a>
      ) : (
        <button type="button" className="wr-link wr-soon" data-cursor-keep aria-label={`${entry.title}: coming soon`} onClick={() => setSoon((n) => n + 1)}>
          {inner}
          {soon ? (
            <span key={soon} className="wr-bubble" role="status">
              Coming soon
            </span>
          ) : null}
        </button>
      )}
    </li>
  );
}

const List = () => (
  <ul className="wr-list">
    {WRITING.map((e) => (
      <Row key={e.title} entry={e} />
    ))}
  </ul>
);

/** One page: the Figma frame, scaled to cover the page and centred, the overflow cropped. */
function Page({ side, w, h, children, onShut }: { side: "left" | "right"; w: number; h: number; children: ReactNode; onShut?: () => void }) {
  const downAt = useRef<{ x: number; y: number } | null>(null);
  const bw = w + BLEED_X;
  const bh = h + 2 * BLEED_Y;
  const k = Math.max(bw / FIG_W, bh / FIG_H);
  const page: CSSProperties = { top: -BLEED_Y, width: bw, height: bh, ...(side === "left" ? { left: -BLEED_X } : null) };
  const fig: CSSProperties = {
    width: FIG_W,
    height: FIG_H,
    transform: `translate(${(bw - FIG_W * k) / 2}px, ${(bh - FIG_H * k) / 2}px) scale(${k})`,
  };
  return (
    <div
      className={`wr-page wr-${side}`}
      style={page}
      // Off the pieces, a click closes the book, and the cursor shows the close cross there (Dvija, 21 Dec). A drag (a page turn) is not
      // a click; the pieces keep their own pointer.
      data-cursor-close={onShut ? "" : undefined}
      onPointerDown={onShut ? (e) => { downAt.current = { x: e.clientX, y: e.clientY }; } : undefined}
      onClick={onShut ? (e) => {
        const d = downAt.current;
        if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
        if ((e.target as Element).closest(".wr-link, a, button")) return;
        onShut();
      } : undefined}
    >
      <div className="wr-fig" style={fig}>
        {children}
      </div>
    </div>
  );
}

export default function WritingSpread({ frame, dispatch }: ViewProps) {
  const readyRef = useViewReady<HTMLDivElement>("writing");
  const narrow = useNarrow();
  const box = useMemo(() => {
    const d = spreadDesk();
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) };
  }, [frame]);

  if (narrow) {
    return (
      <PhoneSheet label="Writing" onBack={() => dispatch({ type: "back" })} onStep={(d) => dispatch({ type: d > 0 ? "nextSection" : "prevSection" })}>
        {/* Dvija's phone screens (18 Dec): the list alone, the right page only, from the top. */}
        <div className="wr-col">
          <List />
        </div>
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
      <div ref={readyRef} className="wr-box" data-blocks-scene style={boxStyle} role="region" aria-label="Writing">
        <div className="wr-inner" style={innerStyle}>
          <Page side="left" w={pw} h={box.d.h} onShut={() => dispatch({ type: "back" })}>
            <Art />
          </Page>
          <Page side="right" w={pw} h={box.d.h} onShut={() => dispatch({ type: "back" })}>
            <h2 className="wr-sr">Writing</h2>
            <List />
          </Page>
        </div>
      </div>
      <Crease frame={frame} pageKey="section:writing" className="wr-crease" />
    </>
  );
}
