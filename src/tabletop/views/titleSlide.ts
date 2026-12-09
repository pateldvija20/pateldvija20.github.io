/**
 * The Work index's geometry, shared by the HTML rows (workSpread.css) and the 3D page art (scene/caseHeroArt.ts drawWorkIndex), so a page
 * turn carries the same page. Pure maths. A title wider than the page slides back and forth while its row is hovered, as anacuna's does.
 */

/* ---------- Type and pill, as shares ---------- */

/** A row's font size as a share of the right page's width (workSpread.css --f: 11.4cqw). */
export const TITLE_F = 0.114;
/** The pill's font size in em of the row's size, and its padding (top, side, bottom), margins and line height, in em of the pill's own size. */
export const PILL_F = 0.19;
export const PILL_PAD_T = 0.42;
export const PILL_PAD_X = 0.8;
export const PILL_PAD_B = 0.34;
export const PILL_LH = 1.1;
export const PILL_MT = 0.72; // lines the pill's top up with the caps' top (CAP_TOP of the row's size)
export const PILL_ML = 0.5;
/** The row's side padding, in em of its size. */
export const SIDE_PAD = 0.146;

/* ---------- The index's rows (anacuna's overlap) ---------- */

/**
 * Row geometry in em of the row's font size, as workSpread.css (--row, --m, the line's padding-top) and Inter Tight's caps: a row is
 * ROW_H high, rows sit ROW_H - OVERLAP apart so the next row covers the foot of the title above, and a hovered row lifts by OVERLAP.
 * Matched to anacuna.com as measured (7 Dec, 1440 px: 94.3 px ABC Monument Grotesk, caps .70 em, in 110 px rows 82.5 px apart, lifted
 * 27.4 px on hover): its caps start .256 em below a row's top rule, the next row hides the lowest 11.5% of them, and a lifted row hides
 * 53% of the caps of the row above. Inter Tight's caps are taller (.727 em) and start lower in the line box, so the numbers differ but
 * the shares are the same.
 */
export const ROW_H = 1.2;
export const OVERLAP = 0.3;
export const TITLE_TOP = 0.105; // the line box starts this far down the row, under the 1px rule
export const CAP_TOP = 0.137; // caps start this far into a line box of height 1
export const BASELINE = 0.864;

/** A row's top, in px, for row `i` of `n` stacked up from the bottom of an area `pageH` px tall (the page above its footer strip) at font size `f` px. */
export function rowTop(i: number, n: number, pageH: number, f: number): number {
  return pageH - ROW_H * f - (n - 1 - i) * (ROW_H - OVERLAP) * f;
}

/**
 * The share of a title's caps the next row covers at rest (the caps run CAP_TOP..BASELINE below the line's top, which is the 1px rule,
 * `rule` em at the page's type size, plus TITLE_TOP; the next row starts at ROW_H - OVERLAP).
 */
export function hiddenCapsShare(rule = 1 / 65): number {
  return (rule + TITLE_TOP + BASELINE - (ROW_H - OVERLAP)) / (BASELINE - CAP_TOP);
}

/** The share of a title's caps covered while the row below it is hovered (lifted by OVERLAP). */
export function hoverCoverShare(rule = 1 / 65): number {
  return (rule + TITLE_TOP + BASELINE - (ROW_H - 2 * OVERLAP)) / (BASELINE - CAP_TOP);
}

/* ---------- The footer strip ---------- */

/**
 * anacuna's footer strip is a 1px rule over a band 45.5 px high under 94.3 px type at 1440 px (measured 7 Dec): .483 em, the rule included.
 * Ours has no text. The rows end on its top rule, so they stack up from `footTop`.
 */
export const FOOT_H = 0.48;

/** The y of the footer strip's top rule, in px, on a page `pageH` px tall at font size `f` px. */
export function footTop(pageH: number, f: number): number {
  return pageH - FOOT_H * f;
}

/* ---------- The preview box on the left page ---------- */

/**
 * The preview box, in desk px: a landscape frame (PREVIEW_RATIO, Dvija's drawn box was about 1.55:1) inset from the left page's top-left
 * corner by the same margin on both sides, PREVIEW_W of the page's width wide. Its height follows from the ratio (about a quarter of the page).
 */
export const PREVIEW_X = 40;
export const PREVIEW_Y = 40;
export const PREVIEW_W = 0.46;
export const PREVIEW_RATIO = 1.55;

export function previewRect(pageW: number, _pageH?: number): { x: number; y: number; w: number; h: number } {
  const w = Math.round(PREVIEW_W * pageW);
  return { x: PREVIEW_X, y: PREVIEW_Y, w, h: Math.round(w / PREVIEW_RATIO) };
}

/* ---------- Long titles slide (anacuna's `mover`) ---------- */

/** anacuna's speed, px per second, linear, back and forth. */
export const SLIDE_SPEED = 100;

/**
 * The least slide worth making, px. A title that overflows by less (its pill only grazes the page's edge) stays still: a slide of a few px at
 * 100 px/s would last a tenth of a second each way and read as a twitch, not as a title passing by.
 */
export const SLIDE_MIN = 24;

/**
 * How far a row's content (title, pill, gap) slides left when the box is `boxW` px wide: anacuna's `Math.min(0, boxWidth - contentWidth)`.
 * `slack` is the content's own trailing padding: an overflow inside it (the pill still whole on the page) is no overflow. A shift shorter
 * than SLIDE_MIN is dropped (see above).
 */
export function slideShift(boxW: number, contentW: number, slack = 0): number {
  const s = boxW - contentW;
  if (s >= -slack || -s < SLIDE_MIN) return 0;
  return s;
}

/** Seconds for one leg of the slide at `speed` px per second (anacuna's getDuration). */
export function slideDuration(shift: number, speed = SLIDE_SPEED): number {
  return Math.abs(shift) / speed;
}

/** Seconds to ease back to rest from `x` px along the slide on leave: short, a little longer the further it has gone. */
export function slideBackDuration(x: number): number {
  return Math.min(0.5, 0.2 + Math.abs(x) / 2000);
}

/* ---------- The hovered row's emoji (anacuna's .content-img) ---------- */

/** The emoji's size in em of the row's type (workSpread.css .ws-img > span). */
export const IMG_SIZE = 1.15;
/** The gap between the pill and the emoji, and the least gap to the page's right edge, in em of the row's size. */
export const IMG_GAP = 0.2;
export const IMG_EDGE = 0.1;

/**
 * The emoji's left edge, px, in a row `boxW` px wide whose title and pill end at `end` px, at font size `f` px: just after the pill when the
 * emoji fits there (title, pill and emoji side by side), else pinned inside the page's right edge (the row's title is cut there anyway).
 */
export function emojiLeft(boxW: number, end: number, f: number): number {
  const x = Math.min(end + IMG_GAP * f, boxW - (IMG_SIZE + IMG_EDGE) * f);
  return Math.round(Math.max(0, x) * 100) / 100;
}
