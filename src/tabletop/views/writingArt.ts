import { RIGHT_DIM_DARK, RIGHT_INK_DARK, RIGHT_PAGE } from "../paper.ts";
import { WRITING } from "./writingCopy.ts";
import { TITLES, TITLE_FONTS, paintSpreadTitle } from "./spreadTitle.ts";

/**
 * The Writing spread's two pages drawn on canvas, for the 3D pages and the turning leaf (scene/caseHeroArt), so a turn to or from
 * Writing carries the real pages instead of blank paper (Dvija, 16 Dec).
 *
 * It mirrors WritingSpread.tsx and writingSpread.css number for number, in Figma frame px (FIG_W x FIG_H): each page canvas is the
 * printed 3D page, which the HTML page also covers, so the frame is scaled to cover the canvas and centred, as the HTML does.
 */
export const WRITING_FIG = { w: 1238.5, h: 1601.16 };
export const WRITING_FONTS = ['400 20px "DM Sans"', '500 32px "DM Sans"', ...TITLE_FONTS];

/** writingSpread.css: the art's ground, and the index page in each desk theme. */
const ART_BG = "#ff3baa";
const THEMES = {
  light: { page: "#fdfeff", ink: "#2a2a2c", dim: "#7a7a7f", rule: "rgba(33, 33, 33, 0.1)" },
  dark: { page: RIGHT_PAGE.dark, ink: RIGHT_INK_DARK, dim: RIGHT_DIM_DARK, rule: "rgba(253, 254, 255, 0.09)" },
} as const;

export const writingDark = () => typeof document !== "undefined" && document.documentElement.dataset.deskTheme === "dark";

/**
 * Figma's own render of the "Writing thumbnail" frame (262:45433, 1239 x 1602, grain included), without its BRAIN DUMP title, which is
 * drawn live over it (spreadTitle.ts). The live page (WritingSpread's Art),
 * the book's page and the turning leaf all show this one image, so nothing changes as one hands over to another. Rebuilding it from
 * the shape file with CSS blending never matched Figma, and drew differently again on a canvas. Re-export it when the frame changes.
 */
export const WRITING_PAGE_SRC = "/assets/writing/page-art.jpg";

/** Puts the Figma frame over a W x H canvas as the HTML page does: scaled to cover, centred. */
function frame(g: CanvasRenderingContext2D, W: number, H: number) {
  const k = Math.max(W / WRITING_FIG.w, H / WRITING_FIG.h);
  g.setTransform(k, 0, 0, k, (W - WRITING_FIG.w * k) / 2, (H - WRITING_FIG.h * k) / 2);
}

/** The left page: the pink ground, then the frame's render laid over it as the HTML lays the frame (cover, centred). */
export function paintWritingLeft(g: CanvasRenderingContext2D, W: number, H: number, art: HTMLImageElement | null) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = ART_BG;
  g.fillRect(0, 0, W, H);
  frame(g, W, H);
  if (art) g.drawImage(art, 0, 0, WRITING_FIG.w, WRITING_FIG.h);
  paintSpreadTitle(g, TITLES.writing);
  g.restore();
}

/** Baseline for text centred in a box at `mid` (CSS centres the font's ascent + descent). */
function baseAt(g: CanvasRenderingContext2D, mid: number) {
  const m = g.measureText("Hg");
  return mid - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
}

/** The right page: the index, in the desk theme's colours. Rows from y 260.5, 120 high with a 1 px rule between; kind at x 184, title at 404. */
export function paintWritingRight(g: CanvasRenderingContext2D, W: number, H: number, dark: boolean) {
  // The page white on the light desk; #232323 with light text on the dark one (Dvija, 16 Dec), as writingSpread.css.
  const t = dark ? THEMES.dark : THEMES.light;
  const ls = g as CanvasRenderingContext2D & { letterSpacing?: string };
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = t.page;
  g.fillRect(0, 0, W, H);
  frame(g, W, H);
  g.textAlign = "start";
  WRITING.forEach((e, i) => {
    const top = 260.5 + 121 * i;
    if (i) {
      g.fillStyle = t.rule;
      g.fillRect(159, top - 1, 926, 1);
    }
    const mid = top + 60;
    g.font = '400 20px "DM Sans"';
    if ("letterSpacing" in g) ls.letterSpacing = "0px";
    g.fillStyle = t.dim;
    g.fillText(e.kind, 184, baseAt(g, mid));
    g.font = '500 32px "DM Sans"';
    if ("letterSpacing" in g) ls.letterSpacing = "-0.32px";
    g.fillStyle = t.ink;
    g.fillText(e.title, 404, baseAt(g, mid));
  });
  if ("letterSpacing" in g) ls.letterSpacing = "0px";
  g.restore();
}
