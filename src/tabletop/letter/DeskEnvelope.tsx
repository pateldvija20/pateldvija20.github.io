import type { KeyboardEvent, MouseEvent } from "react";
import { toDesk, type Frame } from "../deskSpace.ts";
import type { DeskAction, DeskView } from "../deskState.ts";
import { useDeskLayout } from "../deskLayout.ts";
import { overScene } from "../sceneHit.ts";
import Envelope, { ENV_ASPECT, LETTER_FOLD } from "./Envelope.tsx";
import { envSide, letterHand } from "./letterHand.ts";
import "./letter.css";

/**
 * Placement "desk" (Dvija, 21 Dec): the maroon envelope lies in the pile between the résumé and the book, its lower left corner
 * peeking out from under the book. Clicking it (or the nav's About) brings it to the middle (LetterView). Desktop only for now; phones
 * and tablets keep what they had until Dvija's mobile design. Drawn under the 3D scene, so the book covers it where they overlap.
 */
// Desk px: the box Dvija drew over the desk (21 Dec), the envelope standing on end under the book, its left strip showing between the
// résumé and the book. 553 long (it was 430), turned 76° so the label reads down the strip that shows.
// 21 Dec, later: longer and slimmer with the envelope's new shape, its left edge kept where it showed.
// 21 Dec, again: moved to the box she drew lower down, lying on its side and turned 30° anticlockwise, its left part out from
// under the book and the résumé.
export const LETTER_BOX = { cx: 428, cy: 641, w: 570, h: Math.round(570 * ENV_ASPECT), rot: -30 };

/** Notes where the desk envelope lies (on screen) for the letter view to bring it in from there. */
export function handFromDesk(el: HTMLElement | null, frame: Frame) {
  if (!el) return;
  letterHand.from = el.getBoundingClientRect();
  letterHand.rot = LETTER_BOX.rot;
  letterHand.w = LETTER_BOX.w * frame.scale;
  letterHand.tucked = true;
}

export default function DeskEnvelope({ frame, view, dispatch, shown }: { frame: Frame; view: DeskView; dispatch: (a: DeskAction) => void; shown: boolean }) {
  const layout = useDeskLayout();
  if (layout !== "desk") return null;
  const live = shown && (view.kind === "desk" || view.kind === "focus");
  const b = LETTER_BOX;
  const w = b.w * frame.scale, h = b.h * frame.scale;
  const x = frame.ox + b.cx * frame.scale - w / 2;
  const y = frame.oy + b.cy * frame.scale - h / 2;

  const open = (el: HTMLElement) => {
    if (!live) return;
    handFromDesk(el, frame);
    dispatch({ type: "openLetter" });
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    // Where the 3D book is drawn over it, the click is the book's.
    const canvas = document.querySelector<HTMLElement>(".desk-canvas");
    if (canvas && canvas.style.pointerEvents === "auto") return;
    const p = toDesk(frame, e.clientX, e.clientY);
    if (overScene(p.x, p.y)) return;
    open(e.currentTarget);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    open(e.currentTarget);
  };

  return (
    <div
      className="ltd-env"
      role="button"
      tabIndex={live ? 0 : -1}
      aria-label="Open the letter"
      data-away={view.kind === "letter" || !shown || undefined}
      style={{ width: w, height: h, transform: `translate(${x}px, ${y}px) rotate(${b.rot}deg)`, pointerEvents: live ? "auto" : "none", ["--ew" as string]: `${w}px` }}
      onClick={onClick}
      onKeyDown={onKey}
    >
      <div className="ltd-lift">
        <Envelope
          front={envSide.front}
          inside={
            <>
              <div className="ltd-letter" style={{ left: `${((1 - LETTER_FOLD.w) / 2) * 100}%`, top: `${LETTER_FOLD.top * 100}%`, width: `${LETTER_FOLD.w * 100}%`, height: `${LETTER_FOLD.h * 100}%` }} />
              <img className="ltd-pol" src="/assets/about/polaroid.png" alt="" draggable={false} />
            </>
          }
        />
      </div>
    </div>
  );
}
