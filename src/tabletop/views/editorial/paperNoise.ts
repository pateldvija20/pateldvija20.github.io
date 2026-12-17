import { DARK_GRAIN } from "../../paper.ts";
import { rng } from "./stamp.ts";

/**
 * The dark paper's grain, as Figma has it (8 Dec): a duotone noise, a warm light speck (#BA8C66) and a dark speck (#140C04), each at 12% alpha,
 * every pixel one or the other (density 1) and very fine. The spread lays it over each page as a repeating background, the page-turn textures
 * paint it the same way, so the two read as one paper.
 */
export const NOISE_TILE = 256;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

let tile: HTMLCanvasElement | null = null;
let url = "";

export function paperNoiseTile(): HTMLCanvasElement {
  if (tile) return tile;
  // Figma's noise size is 0.2: each speck is a fifth of a pixel, so on screen the specks average out into a fine, quiet grain. The noise is made
  // at 4x and filtered down, which gives the same quiet grain in the HTML (a background) and on the page textures (a pattern).
  const N = NOISE_TILE * 4;
  const big = document.createElement("canvas");
  big.width = big.height = N;
  const bg = big.getContext("2d")!;
  const img = bg.createImageData(N, N);
  const rnd = rng(20260101);
  const hi = hex(DARK_GRAIN.light);
  const lo = hex(DARK_GRAIN.dark);
  const a = Math.round(DARK_GRAIN.alpha * 255);
  for (let i = 0; i < N * N; i++) img.data.set([...(rnd() < 0.5 ? hi : lo), a], i * 4);
  bg.putImageData(img, 0, 0);
  const c = document.createElement("canvas");
  c.width = c.height = NOISE_TILE;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(big, 0, 0, NOISE_TILE, NOISE_TILE);
  tile = c;
  return c;
}

/** The tile as a data URL for a CSS background (made once). */
export function paperNoiseUrl(): string {
  if (!url) url = paperNoiseTile().toDataURL("image/png");
  return url;
}

/** Lays the grain over a canvas region `w` x `h` (in the context's current units), one speck about `speck` units across. */
export function fillGrain(g: CanvasRenderingContext2D, w: number, h: number, speck = 1) {
  const pat = g.createPattern(paperNoiseTile(), "repeat");
  if (!pat) return;
  g.save();
  g.scale(speck, speck);
  g.fillStyle = pat;
  g.fillRect(0, 0, w / speck, h / speck);
  g.restore();
}
