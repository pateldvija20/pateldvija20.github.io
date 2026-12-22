/**
 * How far the case-study reader has lifted the Work book away: 0 (book on the desk) to 1 (gone). The reader's
 * scroller writes it, the book reads it each frame, so scrolling never re-renders React. Pure: no React or three.
 */
export const liftRef = { current: 0 };

/** Fraction of the viewport height the reader must scroll before the book is fully lifted. */
export const LIFT_DISTANCE = 0.4;

/** Scroll progress to lift: 0 at the top, 1 once `LIFT_DISTANCE` of the viewport height is scrolled. */
export function liftFromScroll(scrollTop: number, viewportH: number): number {
  if (scrollTop <= 0) return 0;
  if (viewportH <= 0) return 1;
  return Math.min(1, scrollTop / (viewportH * LIFT_DISTANCE));
}

/**
 * The case study's hero slot in window px, as the reader last measured it (zero until it has). While a case is open the book
 * follows it, shrunk and tilted, and scrolls with the page: the shelf's `heroRect`.
 */
export const heroRect = { x: 0, y: 0, w: 0, h: 0 };

/** The window-px rectangle the book may be drawn inside while a case is open (the scrolling column, below any sticky bar). `on` is false otherwise. */
export const keepRect = { x0: 0, y0: 0, x1: 0, y1: 0, on: false };

/** How far the book has flown into the case study's hero slot, 0 (on the desk or the open spread) to 1 (in the slot). DeskBook writes it each frame; the soft shadow under the book fades in with it. */
export const heroFollow = { mix: 0 };
