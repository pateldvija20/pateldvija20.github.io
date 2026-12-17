import type { CSSProperties } from "react";

/**
 * The case-study pages are black (Dvija, 10 Dec): one near-black page for every project, #212121 (no pure black), with each project's
 * accent taken from its spread's left page. Bind Desk's left page is #3A3A3A, which would not show on #212121, so its accent is the
 * orange of its file box (Dvija chose it). The accent marks the section in view, buttons and links, and section labels.
 * The page reads the `--cs-*` tokens (CaseStudy, caseStudyBits, caseStudyKit) and the shared `--color-*` roles, so both are set here.
 */
const ACCENT: Record<string, string> = {
  "bind-desk": "#FFA033",
  "billy-and-buddy": "#A3EFE6",
  solace: "#82C147",
};
const FACE = "#212121";
const INK = "#F5F5F5";
/** Bold highlights in body copy: near-white over the grey body text, no accent (Dvija, 12 Dec). */
const STRONG = "#EDEDED";
const FALLBACK_ACCENT = INK;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** `a` moved toward `b` by t (0..1), as #rrggbb. */
export function mix(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function caseAccent(slug: string): string {
  return ACCENT[slug] ?? FALLBACK_ACCENT;
}

/** The CSS variables that turn one case-study page black, with its accent. */
export function caseTheme(slug: string): CSSProperties {
  const face = FACE;
  const accent = caseAccent(slug);
  const muted = mix(face, INK, 0.68);
  const raised = mix(face, INK, 0.06);
  const sunken = mix(face, INK, 0.11);
  const divider = mix(face, INK, 0.18);
  return {
    colorScheme: "dark",
    "--cs-face": face,
    "--cs-ink": INK,
    "--cs-muted": muted,
    "--cs-divider": divider,
    "--cs-well": sunken,
    "--cs-accent": accent,
    "--cs-strong": STRONG,
    "--color-surface-page": face,
    "--color-surface-raised": raised,
    "--color-surface-sunken": sunken,
    "--color-border-subtle": divider,
    "--color-text-primary": INK,
    "--color-text-secondary": muted,
    "--color-action-bg": accent,
    "--color-action-fg": face,
  } as CSSProperties;
}
