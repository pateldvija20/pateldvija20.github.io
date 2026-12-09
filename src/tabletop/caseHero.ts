/**
 * What the open book's own pages show while a case study is open, and on a project's spread in the Work book: the project's hero image on the left page, its title, tag and
 * short description on the right (storyboard frame 3). The book (DeskBook) writes it each frame, the pages (OpenBook) read it.
 * Pure: no React, no three.
 */
export const caseHero = {
  /** The case whose pages are drawn ("" for none). Kept while the book flies back so the pages do not go blank under it. */
  slug: "",
  /** How much of the case's pages show over the blank paper, 0..1. */
  mix: 0,
  /** Set by TabletopApp while the Work index is held back after leaving a case: the pages keep the case until the index is there. */
  held: false,
  /** Set by TabletopApp: the project whose spread the open book is showing on the Work book ("" when it is on the index or another section). Follows the page turn: it changes when the new pages swap in. */
  spread: "",
  /**
   * What each page and the turning leaf draw right now ("" for blank paper). Outside a page turn all four are `slug`; during one the book
   * (DeskBook) sets them from `turnPages` so the right page changes as the leaf lifts off it and the left as the leaf lands on it,
   * and the leaf carries the old right page on its front and the new left page on its back (or the mirror when turning back).
   */
  leftSlug: "",
  rightSlug: "",
  frontSlug: "",
  backSlug: "",
};
