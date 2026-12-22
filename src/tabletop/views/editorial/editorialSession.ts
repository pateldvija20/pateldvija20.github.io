import type { Rect } from "./editorialFlow.ts";

/**
 * What the Bind Desk spread remembers for the session (until the page reloads): where the visitor left the picture, and whether it is being
 * dragged now. The spread's own scroll-to-open and swipe-to-open read `dragging` and `lastEnd` so a drag never opens the case study.
 */
export const editorialSession: {
  /** The picture's top left on the left page, once it has been moved. */
  pos: { x: number; y: number } | null;
  dragging: boolean;
  lastEnd: number;
  /** Called after a drag ends so the page-turn pages can be drawn with the picture where it was left. */
  onSettle: (() => void) | null;
} = { pos: null, dragging: false, lastEnd: -1e9, onSettle: null };

export const imageAt = (base: Rect): Rect => (editorialSession.pos ? { ...base, ...editorialSession.pos } : base);
