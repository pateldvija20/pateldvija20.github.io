import type { CSSProperties } from "react";
import { WHITE, BLACK } from "../shades";

/**
 * The case-study pages follow the desk's theme (Dvija, 18 Dec): the black ramp of the shade scale in dark, the white ramp in light
 * (index.css), the same colours as the desk behind them (tabletop.css, switched by `<html data-desk-theme>`). caseReader.css picks
 * each role (`--case-bg`, `--case-ink`, `--case-muted`, `--case-raised`, `--case-sunken`, `--case-divider`) from the scale per theme.
 *
 * Each project's accent is its own colour, taken from its spread (Bind Desk's left page is #3A3A3A, so its accent is the orange of its
 * file box; Dvija chose it). Fills (buttons) use it as is in both themes. Accent *text* (section labels, the section in view, links)
 * uses it as is on the dark page; on the light page the bright accents would not read (#A3EFE6 on it is about 1.2:1), so there
 * it is the same hue deepened just far enough to reach 4.5:1.
 * The page reads the `--cs-*` tokens (CaseStudy, caseStudyBits, caseStudyKit) and the shared `--color-*` roles, so both are set here.
 */
const ACCENT: Record<string, string> = {
  "bind-desk": "#FFA033",
  "billy-and-buddy": "#A3EFE6",
  solace: "#82C147",
};
/** The light theme's page and type (white Base and black 40; shades.ts), which the accent text is checked against. */
const LIGHT_BG = WHITE.base;
const LIGHT_INK = BLACK[40];

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** `a` moved toward `b` by t (0..1), as #rrggbb. */
export function mix(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
}

const luminance = (c: string) => {
  const [r, g, b] = hex(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The accent deepened toward the light theme's ink in small steps until it reads at 4.5:1 on the light page. */
function readableOnLight(accent: string): string {
  for (let t = 0; t <= 1; t += 0.02) {
    const c = mix(accent, LIGHT_INK, t);
    if (contrast(c, LIGHT_BG) >= 4.5) return c;
  }
  return LIGHT_INK;
}

/** The project's own colour, or null for a project without one (its accents then use the page's type colour). */
export function caseAccent(slug: string): string | null {
  return ACCENT[slug] ?? null;
}

/** The CSS variables that give one case-study page the desk's theme and the project's accent. */
export function caseTheme(slug: string): CSSProperties {
  const accent = caseAccent(slug);
  const bg = "var(--case-bg)";
  const ink = "var(--case-ink)";
  const muted = "var(--case-muted)";
  const raised = "var(--case-raised)";
  const sunken = "var(--case-sunken)";
  const divider = "var(--case-divider)";
  return {
    // caseReader.css picks between these two by theme, as --case-accent-text.
    "--case-accent-dark": accent ?? ink,
    "--case-accent-light": accent ? readableOnLight(accent) : ink,
    "--cs-face": bg,
    "--cs-ink": ink,
    "--cs-muted": muted,
    "--cs-divider": divider,
    "--cs-well": sunken,
    "--cs-accent": "var(--case-accent-text)",
    "--cs-strong": ink,
    "--color-surface-page": bg,
    "--color-surface-raised": raised,
    "--color-surface-sunken": sunken,
    "--color-border-subtle": divider,
    "--color-text-primary": ink,
    "--color-text-secondary": muted,
    // Buttons: the project's colour as is, with dark type on it (every accent is a light colour).
    "--color-action-bg": accent ?? ink,
    "--color-action-fg": accent ? "var(--case-on-accent)" : bg,
  } as CSSProperties;
}
