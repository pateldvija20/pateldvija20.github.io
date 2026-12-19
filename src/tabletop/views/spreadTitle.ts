/**
 * The big two-line title on the section spreads' left pages: CASE STUDIES (Work), BRAIN DUMP (Writing) and PLAYGROUND (Figma 286:47464,
 * 262:45433, 291:47998). One shared size, place and line height, Playground's (Dvija, 16 Dec): 260.5 px, line-height 1, 50 px from the
 * left edge, the block centred at y 1291 of the 1239 x 1601 frame. DM Sans 600 at opsz 14 (a pinned copy, public/fonts) with some
 * letters in Aleo 600 italic, as in the frames.
 *
 * Drawn as live text over title-free renders of the frames. Figma's blends over the letters can't be redrawn, so each title is a
 * top-to-bottom gradient sampled from Figma's own render of its letters. The HTML page (SpreadTitle.tsx) and the page-turn canvases
 * (paintSpreadTitle) both read these numbers.
 */
export const TITLE = { left: 50, mid: 1291, size: 260.5 } as const;

export type TitleRun = { t: string; i?: true };
export type SpreadTitleDef = { label: string; lines: TitleRun[][]; top: string; bottom: string };

export const TITLES = {
  work: {
    label: "Case studies",
    lines: [
      [{ t: "C" }, { t: "A", i: true }, { t: "S" }, { t: "E", i: true }],
      [{ t: "ST" }, { t: "U", i: true }, { t: "D" }, { t: "IE", i: true }, { t: "S" }],
    ],
    top: "#c4f0ff",
    bottom: "#aef0ff",
  },
  writing: {
    label: "Brain dump",
    lines: [
      [{ t: "BR" }, { t: "AI", i: true }, { t: "N" }],
      [{ t: "D" }, { t: "U", i: true }, { t: "MP" }],
    ],
    top: "#fffea6",
    bottom: "#fffed0",
  },
  playground: {
    label: "Playground",
    lines: [
      [{ t: "PL" }, { t: "A", i: true }, { t: "Y" }],
      [{ t: "GR" }, { t: "OU", i: true }, { t: "ND" }],
    ],
    // Figma 306:48335 (Dvija, 19 Dec): the pale pink the frame's grain and glow give its 70% white.
    top: "#fedbff",
    bottom: "#f5c8fe",
  },
} satisfies Record<string, SpreadTitleDef>;
export type TitleKey = keyof typeof TITLES;

export const TITLE_FAMILY = `"DM Sans Title", "DM Sans", ui-sans-serif, system-ui, sans-serif`;
export const TITLE_ITALIC_FAMILY = `Aleo, Georgia, serif`;
const font = (italic: boolean) =>
  italic ? `italic 600 ${TITLE.size}px ${TITLE_ITALIC_FAMILY}` : `600 ${TITLE.size}px ${TITLE_FAMILY}`;
/** For document.fonts.load before a canvas draws the title. */
export const TITLE_FONTS = [font(false), font(true)];

/** Draws a title in the frame's own px (the caller has set the frame's transform). */
export function paintSpreadTitle(g: CanvasRenderingContext2D, def: SpreadTitleDef) {
  const s = TITLE.size;
  const top = TITLE.mid - (def.lines.length * s) / 2;
  g.save();
  const grad = g.createLinearGradient(0, top, 0, top + def.lines.length * s);
  grad.addColorStop(0, def.top);
  grad.addColorStop(1, def.bottom);
  g.fillStyle = grad;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
  // CSS centres the parent font's ascent + descent in each line-height-1 line box; the runs sit on that baseline.
  g.font = font(false);
  const m = g.measureText("H");
  const base = (s - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  def.lines.forEach((line, n) => {
    let x = TITLE.left;
    for (const r of line) {
      g.font = font(!!r.i);
      g.fillText(r.t, x, top + n * s + base);
      x += g.measureText(r.t).width;
    }
  });
  g.restore();
}
