/**
 * The paper colour of each open-book page, in one place, so the page art, the HTML spreads and the turning leaf
 * (its back, the curl and the peel) all agree.
 *
 * The four project spreads (Figma, 10 Dec) each have their own LEFT page colour (Bind Desk grey, Greenera green, Billy & Buddy mint, Boeing's
 * blueprint blue) and share one RIGHT page, the warm light grey #F5F5F5.
 * Every other page (the Work index, About, Playground) keeps the cool white of revision 2.8.
 */

export const LIGHT_PAPER = "#FDFDFE";

/** The right page of every section spread (Work, Playground, About, Writing): the page white on the light desk, a dark grey on the
 *  dark one (Dvija, 16 Dec), its text light. */
export const RIGHT_PAGE = { light: "#fdfdfe", dark: "#242526" } as const;
/** The text on the dark page, and its quieter second tone. */
export const RIGHT_INK_DARK = "#d7d7d7";
export const RIGHT_DIM_DARK = "#9b9b9c";
export const deskIsDark = () => typeof document !== "undefined" && document.documentElement.dataset.deskTheme === "dark";
export const rightPage = () => (deskIsDark() ? RIGHT_PAGE.dark : RIGHT_PAGE.light);
/** The right page's text colour: `light` is the spread's own ink on the light desk. */
export const rightInk = (light: string) => (deskIsDark() ? RIGHT_INK_DARK : light);
/** Bind Desk's left page. */
export const DARK_PAPER = "#0B0806";
/** Bind Desk's left page on the new spread (Figma, 10 Dec), the grey of its Work-index band. */
export const BIND_DESK_LEFT = "#3A3A3A";
/** Greenera's left page: the second stop of its green gradient. */
export const GREENERA_LEFT = "#82C147";
/** Billy & Buddy's left page: its mint backdrop, as it is toward the page's side edges. */
export const BILLY_LEFT = "#A3EFE6";
/** Bind Desk's right page. */
export const EDITORIAL_LIGHT = "#F5F5F5";

export type PageSide = "left" | "right";

/** Figma's duotone grain on both Bind Desk pages: a warm light speck and a dark speck, each at 12% alpha. */
export const DARK_GRAIN = { light: "#BA8C66", dark: "#140C04", alpha: 0.12 };

/** A page key as `useSectionFlip`'s `pageKey` writes it: a project slug, "section:<name>", or "" for none. */
export function isProjectPage(key: string): boolean {
  return key !== "" && !key.startsWith("section:");
}

/** Boeing's left page: the blueprint blue of the Figma design (its right page is the editorial light grey). */
export const BLUEPRINT_PAPER = "#002F9E";

/** The project slugs whose spread is the editorial paper (retired: Bind Desk moved to the shared spread, so none). */
export const EDITORIAL_SLUGS: ReadonlySet<string> = new Set([]);
/** @deprecated name kept for older imports; same set. */
export const DARK_SLUGS = EDITORIAL_SLUGS;

/** Spreads with their own paper on each side, by slug. Every other page is LIGHT_PAPER. */
export const SPREAD_PAPERS: Readonly<Record<string, { left: string; right: string }>> = {
  "bind-desk": { left: BIND_DESK_LEFT, right: EDITORIAL_LIGHT },
  solace: { left: GREENERA_LEFT, right: EDITORIAL_LIGHT },
  "billy-and-buddy": { left: BILLY_LEFT, right: EDITORIAL_LIGHT },
  boeing: { left: BLUEPRINT_PAPER, right: EDITORIAL_LIGHT },
  // The Writing spread's art page is pink to its edges (Figma, 16 Dec), so blank paper and the leaf's back start pink, not white.
  "section:writing": { left: "#FF3BAA", right: LIGHT_PAPER },
  // The other section spreads' art pages, so blank paper under them (a page turn's last frames, before the HTML is up) is the art's own
  // colour, never a white flash (Dvija, 16 Dec): Work's CASE STUDIES blue, Playground's deep purple, About's orange.
  "section:work": { left: "#0073FF", right: LIGHT_PAPER },
  "section:playground": { left: "#0C0025", right: LIGHT_PAPER },
  "section:about": { left: "#F6622D", right: LIGHT_PAPER },
};

export function isEditorialPage(key: string): boolean {
  return EDITORIAL_SLUGS.has(key);
}

/** The paper colour of one page side of a spread. */
export function paperColor(key: string, side: PageSide = "left"): string {
  // Every section's right page follows the desk's theme, as its HTML does (#242526 on the dark desk).
  if (side === "right" && key.startsWith("section:")) return rightPage().toUpperCase();
  const p = SPREAD_PAPERS[key];
  if (!p) return LIGHT_PAPER;
  return side === "left" ? p.left : p.right;
}

/** Whether this page side is dark paper (Bind Desk's and Boeing's left pages). */
export function isDarkPage(key: string, side: PageSide = "left"): boolean {
  const c = paperColor(key, side);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 < 128;
}
