import { createElement, type CSSProperties, type ElementType } from "react";
import "./type.css";
export { drawTitleText } from "./titleCanvas.ts";

/**
 * A title in the site's title face (Dvija, 13 Dec): consonants in DM Sans, vowels in Aleo italic at the title's own weight,
 * sized to stand exactly as tall as the DM Sans around them (0.9705 em: see type.css).
 */
const VOWELS = /([aeiouAEIOU]+)/;

export function titleParts(text: string): { text: string; vowel: boolean }[] {
  return text
    .split(VOWELS)
    .filter(Boolean)
    .map((t) => ({ text: t, vowel: VOWELS.test(t) }));
}

export default function Title({
  text,
  as = "span",
  className,
  style,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
}) {
  return createElement(
    as,
    { className: className ? `t-title ${className}` : "t-title", style },
    <span className="t-sr">{text}</span>,
    titleParts(text).map((p, i) =>
      p.vowel ? (
        <span key={i} className="t-v" aria-hidden>
          {p.text}
        </span>
      ) : (
        <span key={i} aria-hidden>
          {p.text}
        </span>
      ),
    ),
  );
}
