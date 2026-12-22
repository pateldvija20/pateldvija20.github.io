/**
 * The letter's rubber stamps (Dvija, 21 Dec): the star and the rock-on hand. It becomes an ink mask the Stamp tool's print code understands (ink.ts: an `img` art,
 * its ink as alpha), drawn once.
 */
import type { Art } from "../playground/items/stamp/ink.ts";

const PX = 400;

/**
 * The stamp is the yellow star with eyes from the site's tab icon (public/favicon-light.svg), without the cushion behind it and with
 * no frame (Dvija, 21 Dec). It prints as the star's shape in yellow ink, the eyes left bare.
 */
const STAR = "M286.435 728.472C224.693 741.448 180.986 669.543 220.933 620.709L336.413 479.541L249.836 308.658C221.322 252.378 279.465 191.549 336.974 217.496L503.221 292.505L645.874 164.647C692.856 122.538 766.659 162.956 756.482 225.221L727.059 405.219L887.48 509.917C940.314 544.4 920.374 626.153 857.596 632.437L676.117 650.605L616.503 832.657C596.869 892.615 512.745 894.513 490.427 835.501L437.91 696.638L286.435 728.472Z";
const EYES = [
  { cx: 573, cy: 333.519 },
  { cx: 669.753, cy: 381.517 },
];
// The star's box in the icon's units.
const BOX = { x: 180, y: 140, w: 760, h: 760 };
export const STAR_YELLOW = "#FFE168";

/** Draws the star, centred, filling `fit` of the canvas. */
function drawStar(g: CanvasRenderingContext2D, fit: number, fill: string, eyes: "clear" | string) {
  const k = (PX * fit) / BOX.w;
  g.save();
  g.translate(PX / 2, PX / 2);
  g.scale(k, k);
  g.translate(-(BOX.x + BOX.w / 2), -(BOX.y + BOX.h / 2));
  g.fillStyle = fill;
  g.fill(new Path2D(STAR));
  if (eyes === "clear") g.globalCompositeOperation = "destination-out";
  g.fillStyle = eyes === "clear" ? "#000" : eyes;
  for (const e of EYES) {
    g.beginPath();
    g.ellipse(e.cx, e.cy, 28, 20.5, (120 * Math.PI) / 180, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

const FACES = new Map<string, string>();
/** The stamp's face as seen on its block: the yellow star with its eyes. */
export const faceOf = (artId: string) => FACES.get(artId);

async function build(): Promise<Art> {
  // The print: the star as ink (black is ink in a mask), its eyes bare.
  const c = document.createElement("canvas");
  c.width = c.height = PX;
  drawStar(c.getContext("2d")!, 0.9, "#000", "clear");
  const f = document.createElement("canvas");
  f.width = f.height = PX;
  drawStar(f.getContext("2d")!, 0.9, STAR_YELLOW, "#212121");
  FACES.set("star", f.toDataURL("image/png"));
  return { id: "star", name: "Star", kind: "img", src: c, url: c.toDataURL("image/png") };
}

/**
 * The rock-on hand (Dvija, 21 Dec: it joins the star), from her drawing (public/assets/letter/stamps/rock-on.png, black lines on clear).
 * Like the star it is a filled shape: its face is yellow inside with the drawn lines dark, and it prints the inside as ink with the
 * lines left bare, so the fingers read.
 */
async function buildRock(): Promise<Art> {
  const img = new Image();
  img.src = "/assets/letter/stamps/rock-on.png";
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = PX;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const k = (PX * 0.86) / Math.max(img.naturalWidth, img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  g.drawImage(img, (PX - w) / 2, (PX - h) / 2, w, h);
  const src = g.getImageData(0, 0, PX, PX);
  const a = src.data;
  const n = PX * PX;
  const line = new Uint8Array(n);
  for (let i = 0; i < n; i++) line[i] = a[i * 4 + 3] > 90 ? 1 : 0;
  // Outside: everything reachable from the edges without crossing a line.
  const out = new Uint8Array(n);
  const stack: number[] = [];
  for (let i = 0; i < PX; i++) stack.push(i, n - 1 - i, i * PX, i * PX + PX - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (out[i] || line[i]) continue;
    out[i] = 1;
    const x = i % PX;
    if (x > 0) stack.push(i - 1);
    if (x < PX - 1) stack.push(i + 1);
    if (i >= PX) stack.push(i - PX);
    if (i < n - PX) stack.push(i + PX);
  }
  const mask = g.createImageData(PX, PX);
  const face = g.createImageData(PX, PX);
  const [yr, yg, yb] = [0xff, 0xe1, 0x68];
  for (let i = 0; i < n; i++) {
    const inside = !out[i] && !line[i];
    if (inside) {
      mask.data[i * 4 + 3] = 255;
      face.data.set([yr, yg, yb, 255], i * 4);
    } else if (line[i] || a[i * 4 + 3]) {
      face.data.set([0x21, 0x21, 0x21, a[i * 4 + 3]], i * 4);
    }
  }
  g.putImageData(mask, 0, 0);
  const f = document.createElement("canvas");
  f.width = f.height = PX;
  f.getContext("2d")!.putImageData(face, 0, 0);
  FACES.set("rock", f.toDataURL("image/png"));
  return { id: "rock", name: "Rock on", kind: "img", src: c, url: c.toDataURL("image/png") };
}

let job: Promise<Art[]> | null = null;
/** The letter's stamp, built on first use: only the yellow star (Dvija, 21 Dec). The rock-on hand is the Playground Stamp tool's. */
export const handStamps = () => (job ??= build().then((a) => [a]));
let pgJob: Promise<Art[]> | null = null;
/** The Playground Stamp tool's own two (Dvija, 21 Dec): the star and the rock-on hand, ahead of its two Figma stamps. */
export const playgroundStamps = () => (pgJob ??= Promise.all([build(), buildRock()]));
