/**
 * Closing the book from its last page (Dvija, 12 Dec): a click on the last spread's right page closes it from the back. The right half (the
 * pages and the back board) swings over the spine onto the left, so the book lies back cover up; it rolls over onto its front while the
 * dark behind it fades; then it slides back to its place on the desk. PageTurn starts it, DeskBook plays it. Pure: no React, no three.
 */
export const backClose = {
  /** Under way (the swing or the roll). */
  on: false,
  /** When it started (performance.now()). */
  t0: 0,
};

/** The swing: the cover hinge's own close (DeskScene, 1 s), run with the halves' roles swapped. */
export const SWING_MS = 1000;
/** The roll onto the front, the dark fading as it goes. */
export const ROLL_MS = 750;

/** power3.inOut, as the cover's hinge eases. */
export function inOut3(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
