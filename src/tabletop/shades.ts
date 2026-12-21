/**
 * The site's shade scale, for code that paints with hex rather than CSS (canvas, three.js). index.css holds the same values as
 * `--white-*`, `--light-grey-*`, `--dark-grey-*` and `--black-*`; change both together. Base is each ramp's colour, 0-50 its tints (0 the
 * farthest), and black alone has 90 past Base (Dvija, 19 Dec).
 */
export const WHITE = {
  0: "#FEFEFE",
  10: "#FDFEFE",
  20: "#FCFDFD",
  30: "#FCFCFC",
  40: "#FBFBFB",
  50: "#FAFBFB",
  base: "#F9FAFA",
} as const;

export const LIGHT_GREY = {
  0: "#D7D8D8",
  10: "#BCBDBD",
  20: "#9B9C9C",
  30: "#797A7A",
  40: "#585959",
  50: "#474848",
  base: "#363737",
} as const;

export const DARK_GREY = {
  0: "#2D2E2E",
  10: "#282929",
  20: "#242525",
  30: "#1F2020",
  40: "#1B1C1C",
  50: "#121313",
  base: "#0B0C0C",
} as const;

export const BLACK = {
  0: "#E3E4E4",
  10: "#ACADAD",
  20: "#838484",
  30: "#5A5B5B",
  40: "#313232",
  50: "#1C1D1D",
  base: "#0E0F0F",
  90: "#060707",
} as const;
