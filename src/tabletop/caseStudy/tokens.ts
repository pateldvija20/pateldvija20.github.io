/**
 * Design tokens, as the code uses them.
 *
 * Names follow design-system convention (category-role, as in the W3C design
 * tokens format and Material / Carbon / Polaris) and the scales are Tailwind's.
 * Colour, space, radius, border and weight are CSS variables defined for both
 * modes in `index.css`; type is a set of roles, defined here, because a role is
 * a size, a line height, a weight and a tracking together.
 *
 * The UI inspector (`src/dev/Inspector.tsx`) reads this file to say which token
 * a value is, so keep the two in step.
 */

/** Colour roles, as CSS variables (light and dark values live in index.css). */
export const COLOR = {
  surfacePage: "var(--color-surface-page)",
  surfaceRaised: "var(--color-surface-raised)",
  surfaceSunken: "var(--color-surface-sunken)",
  surfaceMedia: "var(--color-surface-media)",
  borderSubtle: "var(--color-border-subtle)",
  textPrimary: "var(--color-text-primary)",
  textSecondary: "var(--color-text-secondary)",
  statusPositive: "var(--color-status-positive)",
  statusNegative: "var(--color-status-negative)",
  actionBg: "var(--color-action-bg)",
  actionFg: "var(--color-action-fg)",
} as const;

/** The CSS variable behind each colour token, for the inspector. */
export const COLOR_VARS: Record<string, string> = {
  "surface-page": "--color-surface-page",
  "surface-raised": "--color-surface-raised",
  "surface-sunken": "--color-surface-sunken",
  "surface-media": "--color-surface-media",
  "border-subtle": "--color-border-subtle",
  "text-primary": "--color-text-primary",
  "text-secondary": "--color-text-secondary",
  "status-positive": "--color-status-positive",
  "status-negative": "--color-status-negative",
};

/** Space: Tailwind's scale on a 4px base. `space-N` is N x 4px. */
export const SPACE: Record<number, string> = {
  4: "space-1",
  8: "space-2",
  12: "space-3",
  16: "space-4",
  24: "space-6",
  32: "space-8",
  40: "space-10",
  48: "space-12",
  64: "space-16",
  128: "space-32",
};

export const RADIUS: Record<number, string> = { 4: "radius-sm", 12: "radius-lg", 9999: "radius-full" };

export const BORDER: Record<number, string> = { 1: "border-1", 2: "border-2" };

export const WEIGHT: Record<number, string> = { 400: "regular", 500: "medium", 600: "semibold" };

/**
 * Type roles, after Material's type scale. A role is size / line height /
 * weight. Classes are what components use; `TYPE_ROLES` is what the inspector
 * matches against.
 */
export const TYPE = {
  // Each role reads the site scale in type/type.css, so it steps down on tablet and phone (Dvija, 19 Dec).
  display: "font-['DM_Sans'] font-bold text-[length:var(--type-display)] leading-[var(--lh-display)] tracking-[var(--track-display)]", // Display: 30 / 36 / 48-56
  headline: "text-[length:var(--type-h3)] font-medium leading-[var(--lh-h3)] tracking-[-0.01em]", // H3: 19 / 21 / 22
  title: "text-[length:var(--type-body-l)] font-medium leading-[var(--lh-body-l)]", // Body L: 17 / 18 / 18
  body: "text-[length:var(--type-body)] leading-[var(--lh-body)]", // Body: 16 / 16 / 17
  bodySm: "text-[length:var(--type-body-s)] leading-[var(--lh-body-s)]", // Body S: 14 / 15 / 15
} as const;

/** Overline: the mono caps label above sections and blocks. */
export const OVERLINE = {
  fontFamily: "'DM Mono', monospace",
  fontWeight: 400,
  fontSize: "var(--type-body-s)", // Body S size (14 / 15 / 15), in DM Mono caps
  lineHeight: "var(--lh-label)",
  letterSpacing: "var(--track-label)",
} as const;

/** A section or sub-section heading set as an overline (the "TL;DR" look): mono caps, secondary colour. Keep the h2/h3 element; spread this into its style. */
export const OVERLINE_HEAD = {
  ...OVERLINE,
  textTransform: "uppercase",
  color: "var(--color-text-secondary)",
  margin: 0,
} as const;

export const TYPE_ROLES: { name: string; size: number; line: number }[] = [
  // Desktop values (type/type.css); tablet and phone step down from these.
  { name: "display", size: 48, line: 51.8 },
  { name: "headline", size: 22, line: 27.5 },
  { name: "title", size: 18, line: 26.1 },
  { name: "body", size: 17, line: 26.4 },
  { name: "overline", size: 15, line: 18 },
  { name: "body-sm", size: 15, line: 22.5 },
];
