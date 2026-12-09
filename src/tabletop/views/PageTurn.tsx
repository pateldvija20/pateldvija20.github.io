import { useState } from "react";
import { BOOK_POSE, spreadDesk } from "../bookPose.ts";
import { spreadRect, type Frame } from "../deskSpace.ts";
import { nextStopOf, prevStopOf, type DeskAction, type Stop } from "../deskState.ts";
import { rowBySlug } from "../workIndex.ts";
import "./pageTurn.css";

/** Each side, as a share of the spread rectangle's width: the printed pages run this far past it (see WorkSpread's PAGE_BLEED). */
const PAGE_BLEED = 0.0295;
/** The outer-edge strip and the corner, in desk px at the reading size. */
const EDGE = 18;
const CORNER = 104;

const SECTION_LABEL = { work: "Work", playground: "Playground", about: "About" };
const labelOf = (s: Stop) => (s.slug ? (rowBySlug(s.slug)?.title ?? SECTION_LABEL.work) : SECTION_LABEL[s.section]);

/**
 * The open book's page edges as controls: a slim strip down each outer edge and a larger square at the lower outer corner. On
 * hover or focus the corner lifts (a dog-ear curls up), and a click or tap turns the page on to the next stop (right edge: the next project, then Playground, then About) or back
 * to the one before (left edge). There is no right edge on About and no left edge on the Work index. `frame` is the spread views' frame.
 */
export default function PageTurn({ stop, frame, dispatch, instant }: { stop: Stop; frame: Frame; dispatch: (a: DeskAction) => void; instant: boolean }) {
  const [hot, setHot] = useState<"next" | "prev" | null>(null);
  const d = spreadDesk();
  const r = spreadRect(frame, BOOK_POSE, d.w, d.h);
  const bleed = PAGE_BLEED * r.width;
  const s = frame.scale;
  const next = nextStopOf(stop);
  const prev = prevStopOf(stop);

  const side = (dir: "next" | "prev", to: Stop | null) => {
    if (!to) return null;
    const go = () => {
      setHot(null);
      dispatch({ type: dir === "next" ? "nextSection" : "prevSection" });
    };
    const on = {
      onPointerEnter: (e: React.PointerEvent) => e.pointerType !== "touch" && setHot(dir),
      onPointerLeave: () => setHot((h) => (h === dir ? null : h)),
      onPointerDown: () => setHot(dir),
      onFocus: () => setHot(dir),
      onBlur: () => setHot((h) => (h === dir ? null : h)),
      onClick: go,
    };
    const label = dir === "next" ? `Turn the page to ${labelOf(to)}` : `Turn back to ${labelOf(to)}`;
    return (
      <div className={`pt-side pt-${dir}`} data-hot={hot === dir}>
        <span className="pt-curl" aria-hidden style={{ ["--sz" as string]: `${CORNER * 0.5 * s}px` }}>
          <i className="pt-under" />
          <i className="pt-flap" />
        </span>
        <button type="button" className="pt-edge" style={{ width: EDGE * s }} aria-label={label} title={labelOf(to)} {...on} />
        <button type="button" className="pt-corner" style={{ width: CORNER * s, height: CORNER * s }} aria-label={label} title={labelOf(to)} {...on} />
      </div>
    );
  };

  return (
    <div className={instant ? "pt-box pt-now" : "pt-box"} data-blocks-scene style={{ left: r.left - bleed, top: r.top, width: r.width + 2 * bleed, height: r.height }}>
      {side("prev", prev)}
      {side("next", next)}
    </div>
  );
}
