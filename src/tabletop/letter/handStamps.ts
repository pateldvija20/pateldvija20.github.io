/**
 * The envelope's rubber stamp (Dvija, 21 Dec). It becomes an ink mask the Stamp tool's print code understands (ink.ts: an `img` art,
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

let job: Promise<Art[]> | null = null;
/** The stamp, built on first use. */
export const handStamps = () => (job ??= build().then((a) => [a]));
