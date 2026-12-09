/**
 * When the case reader last began leaving, so the Work spread that follows can fade in at once instead of waiting out its first-open
 * delay; and the reader's own way out, so Esc and the browser's Back button can use the same fade as its Back button.
 */
export type LeaveOptions = {
  /** Called in place of the plain "back to the Work index" once the page has faded. */
  then?: () => void;
  /** Scroll the page to the top first (the Back button does; the browser's Back does not wait for it). Default true. */
  scroll?: boolean;
};

export const caseExit: { at: number; leave: ((o?: LeaveOptions) => void) | null } = { at: -1e9, leave: null };
export const EXIT_MS = 220;
