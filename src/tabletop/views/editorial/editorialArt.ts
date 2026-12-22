import { BODY_INK, EDITORIAL, PAGE_W, PAPER, PAPER_RIGHT, RIGHT_INK, TYPE } from "./editorialContent.ts";
import { clampToLeftPage, defaultImageRect, layoutSpread, type SpreadLayout } from "./editorialLayout.ts";
import type { Line, Rect } from "./editorialFlow.ts";
import { editorialSession, imageAt } from "./editorialSession.ts";
import { SHADE_W, shadeStops } from "./editorialShade.ts";
import { fillGrain } from "./paperNoise.ts";
import { STAMP, drawStampCanvas } from "./stamp.ts";
import { fontFamily, typeFor, type Type } from "./editorialType.ts";
import "./editorial.css";
import { DARK_GREY, BLACK } from "../../shades.ts";

/**
 * The editorial spread drawn on canvases: the Bind Desk's two pages (and the right page without its button) as the 3D book's page textures, so a
 * page turn into or out of the spread carries the same dark pages, with the same line layout, grain, picture and stamps as the HTML.
 * The picture is where the visitor left it (the default until moved), redrawn when a drag ends.
 */

export type PageTarget = { g: CanvasRenderingContext2D };

const stampCache = new Map<string, HTMLCanvasElement>();
const SEEDS = [3, 11, 5, 17, 9];
const stampFont = STAMP.font;

function stampCanvas(word: string, seed: number) {
  const key = `${word}:${seed}`;
  let c = stampCache.get(key);
  if (!c) stampCache.set(key, (c = drawStampCanvas(word, seed, 2)));
  return c;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

/** Baseline offset from a line box's top, as CSS centres the glyphs' ascent and descent in it. */
function baseOffset(g: CanvasRenderingContext2D, lineH: number) {
  const m = g.measureText("Hg");
  const a = m.fontBoundingBoxAscent;
  const d = m.fontBoundingBoxDescent;
  return (lineH - (a + d)) / 2 + a;
}

function drawLines(g: CanvasRenderingContext2D, lines: Line[], type: Type, base: number) {
  for (const l of lines) {
    (g as unknown as { wordSpacing: string }).wordSpacing = `${l.wordSpacing}px`;
    g.fillText(l.text, l.x, l.y + base);
  }
  (g as unknown as { wordSpacing: string }).wordSpacing = "0px";
  void type;
}

/** One page of the spread (`side` 0 left, 1 right) onto a canvas `W` px wide whose height follows the page's shape. */
function paintPage(g: CanvasRenderingContext2D, side: 0 | 1, W: number, H: number, layout: SpreadLayout, type: Type, img: Rect, pic: HTMLImageElement | null, cta: boolean) {
  const f = W / PAGE_W;
  const pageH = H / f;
  g.setTransform(f, 0, 0, f, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = side === 0 ? PAPER : PAPER_RIGHT;
  g.fillRect(0, 0, PAGE_W, pageH);

  // The words: the left page's lightened onto the near-black paper, the right page's plain near-black ink, as the HTML's blends do.
  g.font = type.font;
  g.textBaseline = "alphabetic";
  (g as unknown as { fontKerning: string }).fontKerning = "none";
  const base = baseOffset(g, type.lineH);
  if (side === 0) {
    g.globalCompositeOperation = "lighten";
    g.fillStyle = BODY_INK;
    drawLines(g, layout.left, type, base);
  } else {
    g.globalCompositeOperation = "source-over";
    g.fillStyle = RIGHT_INK;
    const r = layout.right;
    drawLines(g, [...r.meta, ...r.title, ...r.description, ...(cta && r.cta ? [r.cta] : [])], type, base);
    // "Read Case-study" is underlined, the arrow after it is not.
    if (cta && r.cta) {
      const i = r.cta.text.indexOf(" \u2192");
      if (i > 0) {
        const w = g.measureText(r.cta.text.slice(0, i)).width;
        const y = r.cta.y + base + type.fontPx * 0.18 + 0.5;
        g.fillRect(r.cta.x, y, w, 1);
      }
    }
  }
  g.globalCompositeOperation = "source-over";

  // The grain.
  fillGrain(g, PAGE_W, pageH);
  // The gutter's shade into the spine.
  const x0 = side === 0 ? PAGE_W - SHADE_W : 0;
  const grad = g.createLinearGradient(x0, 0, x0 + SHADE_W, 0);
  for (const p of shadeStops(side)) grad.addColorStop(Math.min(1, Math.max(0, p.at)), p.color);
  g.fillStyle = grad;
  g.fillRect(x0, 0, SHADE_W, pageH);

  // The picture and the stamps are in the spread's coordinates.
  g.save();
  g.translate(-side * PAGE_W, 0);
  const im = EDITORIAL.image;
  // The picture's resting shadow, as the page has it: a tight contact shadow and a soft one.
  g.save();
  g.fillStyle = BLACK[0];
  for (const [oy, blur, a] of [[1, 2, 0.1], [2, 14, 0.06]] as const) {
    g.shadowColor = `${DARK_GREY.base}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
    g.shadowBlur = blur * f;
    g.shadowOffsetY = oy * f;
    g.beginPath();
    g.roundRect(img.x, img.y, img.w, img.h, im.radius);
    g.fill();
  }
  g.restore();
  g.save();
  g.beginPath();
  g.roundRect(img.x, img.y, img.w, img.h, im.radius);
  g.clip();
  g.fillStyle = BLACK[0];
  g.fillRect(img.x, img.y, img.w, img.h);
  if (pic && pic.naturalWidth > 0) {
    const k = Math.max(img.w / pic.naturalWidth, img.h / pic.naturalHeight);
    const dw = pic.naturalWidth * k;
    const dh = pic.naturalHeight * k;
    g.drawImage(pic, img.x + (img.w - dw) / 2, img.y + (img.h - dh) / 2, dw, dh);
  }
  // The "Open prototype" pill, as the page has it, so the hand-over to the live page does not pop.
  g.font = `400 19px ${fontFamily()}`;
  const label = "Open prototype ↗";
  const pw = g.measureText(label).width + 30;
  const ph = 19 * 1.2 + 13;
  const px = img.x + 16;
  const py = img.y + img.h - 16 - ph;
  g.beginPath();
  g.roundRect(px, py, pw, ph, ph / 2);
  g.fillStyle = "rgba(20,12,4,0.85)";
  g.fill();
  g.strokeStyle = "rgba(186,140,102,0.5)";
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = "#ba8c66";
  g.textBaseline = "middle";
  g.fillText(label, px + 15, py + ph / 2 + 1);
  g.restore();
  const all = [...EDITORIAL.stamps.left.map((p) => ({ ...p, dx: 0 })), ...EDITORIAL.stamps.right.map((p) => ({ ...p, dx: PAGE_W }))];
  all.forEach((p, i) => {
    g.save();
    g.translate(p.x + p.dx, p.y);
    g.rotate((p.rot * Math.PI) / 180);
    g.globalCompositeOperation = "multiply";
    g.drawImage(stampCanvas(p.word, SEEDS[i % SEEDS.length]), 0, 0, 240, 225);
    g.restore();
  });
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
}

/**
 * Draws the three textures now and again whenever a drag ends. `done` is called after the first complete draw (fonts and picture in)
 * and `touch` after every draw, to mark the textures for upload.
 */
export async function paintEditorialPages(t: { left: PageTarget; right: PageTarget; plain: PageTarget }, W: number, H: number, touch: () => void): Promise<void> {
  // The stamps' face (Inter Extra Bold) and the page's own face must be in before anything is drawn: the stamps are cached.
  await Promise.all([document.fonts?.load(stampFont).catch(() => []), document.fonts?.ready]);
  const pic = await loadImage(EDITORIAL.image.src);
  const draw = () => {
    const type = typeFor(TYPE.size, TYPE.lineHeight);
    const pageH = H / (W / PAGE_W);
    const img = clampToLeftPage(imageAt(defaultImageRect()), pageH);
    const layout = layoutSpread(img, type, pageH);
    paintPage(t.left.g, 0, W, H, layout, type, img, pic, true);
    paintPage(t.right.g, 1, W, H, layout, type, img, pic, true);
    paintPage(t.plain.g, 1, W, H, layout, type, img, pic, false);
    touch();
  };
  draw();
  editorialSession.onSettle = draw;
}
