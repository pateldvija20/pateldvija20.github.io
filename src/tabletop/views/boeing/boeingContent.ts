/**
 * The Boeing spread from Dvija's Figma, in one place: both pages are 864 x 1117 frame px (the same width the Bind Desk editorial uses),
 * and the HTML (BoeingSpread.tsx) and the page-turn canvases (boeingArt.ts) both read these numbers, so they cannot drift apart.
 * The pictures are the Figma fills, converted to web-sized .webp with the Figma crops (and mirrors) baked in, so each is drawn
 * to fill its box.
 */

export const SLUG = "boeing";
export const PAGE_W = 864;
export const PAGE_H = 1117;

const DIR = "/assets/projects/boeing/";
export const SRC = {
  top: `${DIR}top.webp`,
  bottom: `${DIR}bottom.webp`,
  frame1: `${DIR}frame-1.webp`,
  frame2: `${DIR}frame-2.webp`,
  frame3: `${DIR}frame-3.webp`,
  lens1: `${DIR}lens-1.webp`,
  lens2: `${DIR}lens-2.webp`,
  crop1: `${DIR}crop-1.webp`,
  crop2: `${DIR}crop-2.webp`,
} as const;
export type SrcKey = keyof typeof SRC;

/** Ink and blues. The Figma's black is the site's #0B0806 (no pure black); its white page is the editorial light grey. */
export const INK = "#0B0806";
export const BLUEPRINT = "#002F9E";
export const BUTTON_BG = "#0D3493";
export const BUTTON_INK = "#EEEAE7";
export const ARROW_FILL = "#F0ECE8";

/** The blueprint grid: 0.785 px lines at 25% opacity, every 4.18% of the page's width and 3.23% of its height (about 36.1 px each way). */
export const GRID = { line: 0.785, color: "#EDEEFD", alpha: 0.25, stepX: PAGE_W * 0.0418, stepY: PAGE_H * 0.0323 };

/** The two wide pictures: the top one from the page's top, the bottom one against its bottom edge, both the full page width. */
export const BANDS: { key: SrcKey; x: number; y: number; w: number; h: number }[] = [
  { key: "top", x: 0, y: 0, w: PAGE_W, h: 648 },
  { key: "bottom", x: 0, y: PAGE_H - 648, w: PAGE_W, h: 648 },
];

/** Framed pictures on the left page. `border` is a hairline drawn inside the box. */
export const FRAMES: { key: SrcKey; x: number; y: number; w: number; h: number; border: number; color: string }[] = [
  { key: "frame1", x: 36, y: 37, w: 393, h: 216, border: 0.319, color: "#EDEEFD" },
  { key: "frame2", x: 393, y: 504, w: 396, h: 177, border: 0.344, color: "#EDEEFD" },
  { key: "frame3", x: 36, y: 825, w: 252, h: 179, border: 1, color: "#EDEAE7" },
];

/** The two magnifier circles, each 99 px across with a 1 px ring. */
export const LENSES: { key: SrcKey; x: number; y: number; d: number }[] = [
  { key: "lens1", x: 560, y: 740, d: 99 },
  { key: "lens2", x: 167, y: 347, d: 99 },
];
export const LENS_RING = "#BCC8D4";

/** The right page's two corner crops of one picture. */
export const CROPS: { key: SrcKey; x: number; y: number; w: number; h: number; border: number; color: string }[] = [
  { key: "crop1", x: 609, y: 0, w: 254.75, h: 233.19, border: 1, color: "#EBE8E5" },
  { key: "crop2", x: 0, y: 940, w: 323.5, h: 176.57, border: 0, color: "#EBE8E5" },
];

/** The right page's text block: 636 wide, centred on the page, a column with a 48 gap. */
export const TEXT = {
  x: 114,
  w: 636,
  /** Centre line of the block (the page's middle, less Figma's half pixel). */
  cy: PAGE_H / 2 - 0.5,
  gap: 48,
  eyebrow: { text: "Beyond the Aisle", size: 20, lineH: 30, weight: 700 },
  title: { lines: ["Rethinking inclusive", "way-finding in the aircraft", "cabin."], size: 48, lineH: 57.6, weight: 700 },
  desc: { w: 390, size: 20, lineH: 28, weight: 500, boldWeight: 700, gap: 32 },
  button: { label: "View Case-study", size: 16, lineH: 24, weight: 500, pad: 8, gap: 10, arrowW: 12.9999, arrowH: 14.7281 },
} as const;

export const EYEBROW = TEXT.eyebrow.text;
export const TITLE = TEXT.title.lines.join(" ");

/** The description, with the two partners in bold. */
export const DESCRIPTION: { text: string; bold?: boolean }[] = [
  { text: "In collaboration with " },
  { text: "Boeing", bold: true },
  { text: " and " },
  { text: "Livewell Collaborative", bold: true },
  { text: ", we explored intuitive, human-centered solutions to make aircraft navigation more accessible, and inclusive for passengers of all abilities." },
];
export const LEDE = DESCRIPTION.map((d) => d.text).join("");

/** The arrow after the button's label (Figma's vector), as one path in a 13 x 14.73 box. */
export const ARROW_PATH =
  "M4.92871 0.292745C5.31914 -0.0976805 5.95223 -0.0974827 6.34277 0.292745L12.707 6.657C13.0976 7.04753 13.0976 7.68054 12.707 8.07106L6.34277 14.4353C5.95223 14.8256 5.31914 14.8257 4.92871 14.4353C4.53829 14.0449 4.53848 13.4118 4.92871 13.0213L9.58594 8.36403H0V6.36403H9.58594L4.92871 1.70681C4.53848 1.31626 4.53829 0.68317 4.92871 0.292745Z";

/** The external case study's address. */
export const CASE_URL = "https://livewellcollaborative.org/work/wayfinding";
