import { TITLE, TITLES, type TitleKey } from "./spreadTitle.ts";
import "./spreadTitle.css";

/**
 * A section's left-page title (spreadTitle.ts), placed in the 1239 x 1601 frame's px. Sizes are `--sp-u` frame px (1px by default), so a
 * phone banner can scale it by setting --sp-u.
 */
export default function SpreadTitle({ which }: { which: TitleKey }) {
  const def = TITLES[which];
  return (
    <h2
      className="st-title"
      aria-label={def.label}
      style={
        {
          "--sp-top": def.top,
          "--sp-bottom": def.bottom,
          "--sp-left": TITLE.left,
          "--sp-mid": TITLE.mid,
          "--sp-size": TITLE.size,
        } as React.CSSProperties
      }
    >
      {def.lines.map((line, n) => (
        <span key={n} className="st-line" aria-hidden>
          {line.map((r, k) => (r.i ? <i key={k}>{r.t}</i> : <span key={k}>{r.t}</span>))}
        </span>
      ))}
    </h2>
  );
}
