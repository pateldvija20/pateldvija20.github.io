/**
 * The site's shade scale (Dvija, 18 Dec; Figma "Untitled" 335:6318), for code that paints with hex rather than CSS (canvas, three.js).
 * index.css holds the same values as `--white-*`, `--black-*` and `--grey-*`; change both together. The number grows darker and `base`
 * sits between 50 and 60. Steps marked "added" fill the Figma frame's long jumps on the same hue line.
 */
export const WHITE = {
  10: "#FEFEFE",
  20: "#FDFDFE",
  30: "#FCFDFE",
  40: "#FBFCFD",
  50: "#FAFBFD",
  base: "#F9FAFC",
  56: "#EBECEE", // added
  58: "#DEDEE0", // added
  60: "#D0D0D2",
  70: "#A6A7A8",
  80: "#7D7D7E",
  90: "#535354",
  100: "#323232",
} as const;

export const BLACK = {
  5: "#E2E4E6", // added
  10: "#CCCED0",
  20: "#AAADB0",
  30: "#808489",
  40: "#565A61",
  50: "#2B3139",
  52: "#1B232B", // added
  54: "#0B151E", // added
  base: "#010812",
  60: "#01070F",
  70: "#01050C",
  80: "#010409",
  90: "#000306",
  100: "#000204",
} as const;

export const GREY = {
  10: "#D7D7D7",
  20: "#BCBCBD",
  30: "#9B9B9C",
  40: "#797A7B",
  50: "#58585A",
  52: "#474749", // added
  base: "#363739",
  60: "#2D2E30",
  70: "#242526",
  80: "#1B1C1D",
  90: "#121213",
  100: "#0B0B0B",
} as const;
