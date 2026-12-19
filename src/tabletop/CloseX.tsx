import type { Ref } from "react";
import { createPortal } from "react-dom";
import "./deskChrome.css";
import "./closeX.css";

/**
 * The one way-out cross (Dvija, 18 Dec): the theme circle's look beside the nav (same size, same glass), at the window's top left.
 * On hover the nav's pill fills it and the ✕ takes the contrast colour, as a nav item does. It replaces every "← Back" and close
 * control: the open book, the résumé, the coffee chat, a case study, a Playground piece and the phone sheets.
 *
 * - `glass`: "clear" over a plain background, "tinted" over busy content (the desk, a page), as the nav bar adapts.
 * - `plain`: no glass, a faded grey circle (the case study's chrome is plain; Dvija, 18 Dec).
 * - `inline`: sits where it is placed (the phone sheet's top bar) instead of fixed to the window's corner.
 */
export default function CloseX({
  onClick,
  label = "Close",
  glass = "tinted",
  plain = false,
  inline = false,
  ref,
}: {
  onClick: () => void;
  label?: string;
  glass?: "clear" | "tinted";
  plain?: boolean;
  inline?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  const button = (
    <button
      ref={ref}
      type="button"
      className="dc-x"
      data-glass={plain ? undefined : glass}
      data-plain={plain || undefined}
      data-inline={inline || undefined}
      data-cursor-keep
      data-blocks-scene
      data-no-close
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <span className="dc-x-hi" aria-hidden />
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
        <path d="m2 2 10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </button>
  );
  // Fixed to the window, so outside any parent that moves or scales (the leaning desk, a panel sliding in).
  return inline ? button : createPortal(button, document.body);
}
