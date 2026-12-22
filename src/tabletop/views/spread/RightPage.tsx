import { Fragment, type CSSProperties } from "react";
import { ARROW_PATH, PRIMARY_LABEL, RIGHT, SECONDARY_LABEL, type SpreadButton, type SpreadContent } from "./spreadContent.ts";

/**
 * The right page shared by the four project spreads (Figma, 10 Dec): the eyebrow and date, the title, the description and two square buttons,
 * in one column centred on the page. Drawn in frame px (1238.5 wide) and scaled with the spread; spreadArt.ts draws the same numbers on canvas.
 */

function Arrow() {
  return (
    <svg aria-hidden className="sp-arrow" viewBox="0 0 18.6347 21.1119" width={RIGHT.btn.arrowW} height={RIGHT.btn.arrowH} fill="currentColor">
      <path d={ARROW_PATH} />
    </svg>
  );
}

const btnStyle = (b: SpreadButton): CSSProperties => ({ background: b.bg, color: b.ink });

/** The buttons. "View Case-study" opens the case reader here (`onOpenCase`) or, when the case lives on another site (`caseUrl`), that address in a new tab; "Prototype" opens in a new tab and is left out when there is none. */
export function SpreadButtons({ c, title, caseUrl, onOpenCase }: { c: SpreadContent; title: string; caseUrl: string; onOpenCase: () => void }) {
  return (
    <div className="sp-btns">
      {caseUrl ? (
        <a className="sp-btn sp-btn-primary" data-blocks-scene href={caseUrl} target="_blank" rel="noreferrer" style={btnStyle(c.primary)} aria-label={`${PRIMARY_LABEL} (opens in a new tab): ${title}`}>
          <span>{PRIMARY_LABEL}</span>
          <Arrow />
        </a>
      ) : (
        <button type="button" className="sp-btn sp-btn-primary" data-blocks-scene style={btnStyle(c.primary)} aria-label={`${PRIMARY_LABEL}: ${title}`} onClick={onOpenCase}>
          <span>{PRIMARY_LABEL}</span>
          <Arrow />
        </button>
      )}
      {c.prototype ? (
        <a className="sp-btn sp-btn-secondary" data-blocks-scene href={c.prototype} target="_blank" rel="noreferrer" style={btnStyle(c.secondary)} aria-label={`${SECONDARY_LABEL} (opens in a new tab): ${title}`}>
          <span>{SECONDARY_LABEL}</span>
          <Arrow />
        </a>
      ) : null}
    </div>
  );
}

export function SpreadTitle({ lines, sheet }: { lines: string[]; sheet?: boolean }) {
  return (
    <h3 className="sp-title" aria-label={lines.join(" ")}>
      {lines.map((l, i) => (
        <Fragment key={l}>
          {i > 0 ? sheet ? " " : <br /> : null}
          <span aria-hidden>{l}</span>
        </Fragment>
      ))}
    </h3>
  );
}

/** The column: row, title, then the description and buttons (gap 45.87 between those two). */
export function RightColumn({ c, title, caseUrl, onOpenCase, sheet }: { c: SpreadContent; title: string; caseUrl: string; onOpenCase: () => void; sheet?: boolean }) {
  return (
    <>
      <div className="sp-row">
        <span className="sp-eyebrow">{c.eyebrow}</span>
        <span className="sp-date">{c.date}</span>
      </div>
      <SpreadTitle lines={c.title} sheet={sheet} />
      <div className="sp-side">
        <p className="sp-desc">{c.description}</p>
        <SpreadButtons c={c} title={title} caseUrl={caseUrl} onOpenCase={onOpenCase} />
      </div>
    </>
  );
}

/** The right page of a spread: fills its page, the column centred on it. */
export default function RightPage(props: { c: SpreadContent; title: string; caseUrl: string; onOpenCase: () => void }) {
  return (
    <div className="sp-column">
      <RightColumn {...props} />
    </div>
  );
}
