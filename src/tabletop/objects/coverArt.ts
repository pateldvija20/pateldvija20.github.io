/**
 * The book's cover, from Dvija's Figma (node 263:45489, 15 Dec): "DVIJA PATEL" top left in DM Sans with Aleo italic letters mixed in,
 * "Design Engineer" top right, "Portfolio" and the year bottom right, and a big blue arc rising from the bottom left over the matcha
 * cloth.
 *
 * The white type is printed into the cloth (Dvija, 15 Dec: "the white should blend in"): the weave shows through it and it does not
 * shine. The blue is a glossy print with a rainbow sheen under the cursor (WorkBook's holoFoil).
 *
 * Units are scene units on the front cover: x from its spine edge, y down from its head. Pure layout, no three.
 */

export const COVER = { w: 0.92, h: 1.14 };

/** The Figma frame (1239 x 1631) is a touch taller than the cover: its width sets the scale, and the bottom type keeps its distance from the foot. */
export const FIGMA = { w: 1239, h: 1631 };
export const FS = COVER.w / FIGMA.w;
/** A Figma y (px) near the foot, kept the same distance from the cover's foot. */
export const fyBottom = (y: number) => COVER.h - (FIGMA.h - y) * FS;

const SANS = '"DM Sans", "Helvetica Neue", Helvetica, Arial, sans-serif';
const SERIF = '"Aleo", Georgia, serif';

/** One run of the name: DM Sans upright, or Aleo semibold italic (the "I", "A" and "E" set in Aleo in Figma). */
type Run = { text: string; serif: boolean };
export const NAME: Run[][] = [
  [
    { text: "DV", serif: false },
    { text: "I", serif: true },
    { text: "J", serif: false },
    { text: "A", serif: true },
  ],
  [
    { text: "P", serif: false },
    { text: "A", serif: true },
    { text: "T", serif: false },
    { text: "E", serif: true },
    { text: "L", serif: false },
  ],
];

/** Sizes and places in Figma px. The name's lines are as tall as its type (leading-none); the role's are 1.2. */
export const TYPE = {
  name: { x: 51, y: 41.84, sans: 128, serif: 124 },
  role: { r: 1179, y: 48.84, size: 48, lead: 1.2 },
  /** The typing caret beside the role's active line (Figma px): its gap from the text, width and height as a share of the type size. */
  caret: { gap: 8, w: 4, h: 0.86 },
  label: { r: 1182, y: 1497, size: 40, text: "Portfolio" },
};

/** The blue arc (Figma "Vector 100 (Stroke)"): where its box sits in Figma px, and its outline in that box. */
export const BLUE = { x: 0, y: -59 };
export const BLUE_PATH =
  "M1256.23 1.83383C1326.33 32.3441 1388.48 79.5066 1450.41 124.096C1612.81 244.854 1766.37 376.157 1914.17 513.425C1987.51 582.236 2060.7 653.165 2127.84 731.259C2160.65 773.783 2197.06 803.797 2216.92 879.731C2218.58 889.587 2219.2 907.865 2212.09 924.612C2205.68 942.912 2183.5 962.285 2166.84 967.986C2152.17 973.928 2138.12 975.801 2124.69 976.16C2115.28 976.487 2106.41 976.038 2097.14 975.039C2076.14 972.415 2065.71 970.192 2049.97 966.441C2042.71 964.687 2033.91 962.222 2027.38 960.38C2021.23 958.681 2014.91 956.826 2008.4 954.813C1905.66 921.7 1816.22 880.462 1721.45 836.065C1345.13 645.996 1319.83 1820.96 1137 2101.28C942.862 2371.93 544.969 1622.07 696.944 1936.87C723.319 1992.28 753.285 2047.05 786.694 2101.28L135.489 2374.83C104.645 2293.55 78.8339 2211.45 58.3404 2128.54C-60.1774 1659.04 -10.9309 1087.84 392.404 711.563C807.418 313.142 1457.01 431.431 1813.18 691.679C1896.13 746.37 1976.83 797.981 2058.79 836.912C2063.87 839.286 2068.7 841.485 2073.26 843.514C2077.59 845.414 2083.15 847.632 2087.82 849.448C2086.9 847.637 2085.97 845.861 2085.04 844.146C2074.01 823.65 2061.77 804.393 2048.64 785.022C1994.84 706.704 1929.61 630.383 1863.87 557.281C1730.82 410.785 1588.03 270.227 1437.45 138.444C1379.85 89.5826 1322.66 38.1557 1256.23 1.83383ZM2102.34 886.782C2101.56 890.822 2102.41 892.404 2102.55 891.587C2102.81 890.529 2102.72 888.879 2102.34 886.782Z";
/** Its fill (a radial gradient, #005EFF at the centre to #87B4FF) and its 4 px edge (#3C3C3C to #B1B1B1), from Figma. */
export const BLUE_FILL = { centre: [428.498, 918.834], angle: 64.9174, scale: [1607.6, 2773.39], from: "#005EFF", to: "#87B4FF" };
export const BLUE_EDGE = { a: [190.498, 372.834], b: [1167.5, 1560.33], from: "#3C3C3C", to: "#B1B1B1", width: 4 };

/**
 * The roles the cover types in turn (Dvija, 18 Dec), two lines each, set right-aligned at the top right. The first is the one painted
 * when the cover is still (reduced motion).
 */
export const ROLES: [string, string][] = [
  ["Design", "Engineer"],
  ["Product", "Designer"],
  ["UX/UI", "Designer"],
  ["Visual", "Designer"],
  ["UX", "Researcher"],
];

/** The role as shown at one moment: its two lines (part typed) and, if lit, the caret on line 0 or 1. */
export type RoleShown = { lines: [string, string]; caret: 0 | 1 | null };

/** Where the role (and its caret) can ever be painted, in Figma px: the widest role plus room, kept clear of the name. */
export const ROLE_BOX = { x0: 760, y0: 36, x1: 1215, y1: 182 };

/** Draws the white type (white on transparent: where the ink is), in scene units. */
export function drawInk(g: CanvasRenderingContext2D, year: number, role: RoleShown = { lines: ROLES[0], caret: null }) {
  g.save();
  g.fillStyle = "#fff";
  g.textBaseline = "top";

  // The name: two lines, left-aligned, its runs set one after another.
  g.save();
  g.scale(FS, FS);
  g.textAlign = "left";
  const N = TYPE.name;
  NAME.forEach((line, i) => {
    let x = N.x;
    const y = N.y + i * N.sans;
    for (const run of line) {
      // Aleo at 124 beside DM Sans at 128 (as in Figma), centred on the same line.
      g.font = run.serif ? `italic 600 ${N.serif}px ${SERIF}` : `600 ${N.sans}px ${SANS}`;
      g.fillText(run.text, x, y + (run.serif ? (N.sans - N.serif) / 2 : 0));
      x += g.measureText(run.text).width;
    }
  });

  // The role, top right.
  g.textAlign = "right";
  const R = TYPE.role;
  g.font = `600 ${R.size}px ${SANS}`;
  const lineTop = (i: number) => R.y + (R.size * (R.lead - 1)) / 2 + i * R.size * R.lead;
  role.lines.forEach((t, i) => g.fillText(t, R.r, lineTop(i)));
  if (role.caret !== null) {
    const C = TYPE.caret;
    g.fillRect(R.r + C.gap, lineTop(role.caret) + (R.size * (1 - C.h)) / 2, C.w, R.size * C.h);
  }
  g.restore();

  // "Portfolio" and the year, bottom right, kept their distance from the foot.
  g.save();
  g.translate(0, fyBottom(TYPE.label.y));
  g.scale(FS, FS);
  g.textAlign = "right";
  const L = TYPE.label;
  g.font = `600 ${L.size}px ${SANS}`;
  [L.text, String(year)].forEach((t, i) => g.fillText(t, L.r, i * L.size));
  g.restore();

  g.restore();
}

/** Into the blue arc's own Figma box: placed by the cover's width, stretched to its height so the arc meets the foot as in Figma. */
function blueSpace(g: CanvasRenderingContext2D) {
  g.scale(FS, COVER.h / FIGMA.h);
  g.translate(BLUE.x, BLUE.y);
}

/** Draws the blue arc in colour (its gradient fill and thin grey edge), in scene units. */
export function drawBlue(g: CanvasRenderingContext2D) {
  g.save();
  blueSpace(g);
  const path = new Path2D(BLUE_PATH);
  // The fill: the SVG's radial gradient is a unit circle under a transform, so fill under that transform, clipped to the arc.
  const F = BLUE_FILL;
  const rad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  rad.addColorStop(0, F.from);
  rad.addColorStop(1, F.to);
  g.save();
  g.clip(path);
  g.translate(F.centre[0], F.centre[1]);
  g.rotate((F.angle * Math.PI) / 180);
  g.scale(F.scale[0], F.scale[1]);
  g.fillStyle = rad;
  g.fillRect(-4, -4, 8, 8);
  g.restore();
  const E = BLUE_EDGE;
  const lin = g.createLinearGradient(E.a[0], E.a[1], E.b[0], E.b[1]);
  lin.addColorStop(0, E.from);
  lin.addColorStop(1, E.to);
  g.strokeStyle = lin;
  g.lineWidth = E.width;
  g.stroke(path);
  g.restore();
}

/** Draws where the blue arc is (opaque on transparent), for its mask. */
export function drawBlueMask(g: CanvasRenderingContext2D) {
  g.save();
  blueSpace(g);
  const path = new Path2D(BLUE_PATH);
  g.fillStyle = "#fff";
  g.fill(path);
  g.strokeStyle = "#fff";
  g.lineWidth = BLUE_EDGE.width;
  g.stroke(path);
  g.restore();
}
