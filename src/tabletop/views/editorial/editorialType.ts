import { TYPE } from "./editorialContent.ts";
import type { Metrics } from "./editorialLayout.ts";

/**
 * The spread's type, measured from the font actually in use. The family lives in ONE place, the CSS variable `--ed-font` (editorial.css);
 * the canvas reads it from there. Until the real face is added the fallback (a typewriter-like monospace) is set a little smaller so
 * its advance is close to the face's, and everything below follows whichever is drawn.
 */

const FALLBACK_STACK = `"Truetypewriter PolyglOTT", "Courier Prime", "Courier New", Courier, "American Typewriter", monospace`;

/** The family list from the CSS variable (the canvas cannot use `var()`). */
export function fontFamily(): string {
  if (typeof document === "undefined") return FALLBACK_STACK;
  return getComputedStyle(document.documentElement).getPropertyValue("--ed-font").trim() || FALLBACK_STACK;
}

/**
 * True when the real face can be drawn: its `@font-face` has arrived, or it is installed on the machine (a family that is neither
 * declared nor installed falls through to the next family, so measuring it with two different fallbacks tells the two cases apart).
 */
export function realFaceLoaded(): boolean {
  if (typeof document === "undefined") return false;
  if (document.fonts) for (const f of document.fonts) if (f.family.replace(/["']/g, "") === TYPE.face && f.status === "loaded") return true;
  const g = (probe ??= document.createElement("canvas").getContext("2d")!);
  const w = (fallback: string) => {
    g.font = `100px "${TYPE.face}", ${fallback}`;
    return g.measureText("iiiiMMMMWW .,").width;
  };
  return w("monospace") === w("serif");
}
let probe: CanvasRenderingContext2D | null = null;

export type Type = Metrics & {
  /** The CSS font shorthand for the size (px) and the family: `font` for canvas and CSS alike. */
  font: string;
  fontPx: number;
  real: boolean;
};

let ctx: CanvasRenderingContext2D | null = null;

/**
 * The type for a layout whose line height is `lineH` px and whose nominal size is `size` px (24 and 36 on the Figma frame). Widths are
 * measured per word and cached; the layout never assumes a character width.
 */
export function typeFor(size: number, lineH: number): Type {
  const real = realFaceLoaded();
  const fontPx = real ? size : size * (TYPE.fallbackSize / TYPE.size);
  const family = fontFamily();
  const font = `400 ${fontPx}px ${family}`;
  ctx ??= document.createElement("canvas").getContext("2d")!;
  const g = ctx;
  const cache = new Map<string, number>();
  const measure = (s: string) => {
    let w = cache.get(s);
    if (w === undefined) {
      g.font = font;
      (g as unknown as { fontKerning: string }).fontKerning = "none";
      w = g.measureText(s).width;
      cache.set(s, w);
    }
    return w;
  };
  return { measure, lineH, font, fontPx, real };
}
