/**
 * Projects whose case study lives on another site, not as a reader here. Pure (no React), so the desk's reducer can read it:
 * "open the case study" on one of these never routes to /work/<slug>/read; the spread's button opens the URL in a new tab instead.
 */
export const EXTERNAL_CASES: Readonly<Record<string, { url: string; label: string }>> = {
  // Boeing wayfinding, written up by LiveWell Collaborative (9 Dec, Dvija).
  boeing: { url: "https://livewellcollaborative.org/work/wayfinding", label: "View Case-study" },
};

export const externalCaseOf = (slug: string) => EXTERNAL_CASES[slug];
