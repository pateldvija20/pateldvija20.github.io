import { EDITORIAL_LIGHT } from "../../paper.ts";
import { SHADE_W, shadeStops } from "../editorial/editorialShade.ts";
import { ARROW_FILL, ARROW_PATH, BANDS, BLUEPRINT, BUTTON_BG, BUTTON_INK, CROPS, DESCRIPTION, EYEBROW, FRAMES, GRID, INK, LENSES, LENS_RING, PAGE_H, PAGE_W, SRC, TEXT, type SrcKey } from "./boeingContent.ts";

/**
 * The Boeing spread drawn on canvases for the 3D book's page textures, so a page turn into or out of it carries the real design (the same
 * numbers as the HTML: boeingContent.ts). The artboard (864 x 1117) is centred on the page's own height, as the HTML centres it.
 */

export type PageTarget = { g: CanvasRenderingContext2D };
export type Imgs = Partial<Record<SrcKey, HTMLImageElement>>;

const FACE = `"DM Sans", ui-sans-serif, system-ui, sans-serif`;
const font = (weight: number, size: number) => `${weight} ${size}px ${FACE}`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

export async function loadAll(): Promise<Imgs> {
  const keys = Object.keys(SRC) as SrcKey[];
  const got = await Promise.all(keys.map((k) => loadImage(SRC[k])));
  const out: Imgs = {};
  keys.forEach((k, i) => {
    const im = got[i];
    if (im) out[k] = im;
  });
  return out;
}

/** Baseline offset from a line box's top, as CSS centres the glyphs' ascent and descent in it. */
function baseOffset(g: CanvasRenderingContext2D, lineH: number) {
  const m = g.measureText("Hg");
  const a = m.fontBoundingBoxAscent;
  const d = m.fontBoundingBoxDescent;
  return (lineH - (a + d)) / 2 + a;
}

function draw(g: CanvasRenderingContext2D, im: HTMLImageElement | undefined, x: number, y: number, w: number, h: number) {
  if (im && im.naturalWidth > 0) g.drawImage(im, x, y, w, h);
}

/** A hairline border laid inside a box. */
function inset(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, bw: number, color: string) {
  if (bw <= 0) return;
  g.strokeStyle = color;
  g.lineWidth = bw;
  g.strokeRect(x + bw / 2, y + bw / 2, w - bw, h - bw);
}

export function paintLeft(g: CanvasRenderingContext2D, imgs: Imgs) {
  g.fillStyle = BLUEPRINT;
  g.fillRect(0, 0, PAGE_W, PAGE_H);
  g.fillStyle = `rgba(237,238,253,${GRID.alpha})`;
  for (let x = 0; x < PAGE_W; x += GRID.stepX) g.fillRect(x, 0, GRID.line, PAGE_H);
  for (let y = 0; y < PAGE_H; y += GRID.stepY) g.fillRect(0, y, PAGE_W, GRID.line);
  for (const b of BANDS) draw(g, imgs[b.key], b.x, b.y, b.w, b.h);
  for (const f of FRAMES) {
    g.save();
    g.beginPath();
    g.rect(f.x, f.y, f.w, f.h);
    g.clip();
    draw(g, imgs[f.key], f.x, f.y, f.w, f.h);
    g.restore();
    inset(g, f.x, f.y, f.w, f.h, f.border, f.color);
  }
  for (const l of LENSES) {
    const r = l.d / 2;
    g.save();
    g.beginPath();
    g.arc(l.x + r, l.y + r, r, 0, Math.PI * 2);
    g.clip();
    draw(g, imgs[l.key], l.x, l.y, l.d, l.d);
    g.restore();
    g.strokeStyle = LENS_RING;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(l.x + r, l.y + r, r - 0.5, 0, Math.PI * 2);
    g.stroke();
  }
}

type Word = { parts: { text: string; bold: boolean }[] };

/** The description's words, each a run of parts so a bold name followed by a comma stays one word. */
function descWords(): Word[] {
  const words: Word[] = [];
  let cur: Word = { parts: [] };
  for (const seg of DESCRIPTION) {
    for (const piece of seg.text.split(/( )/)) {
      if (piece === " ") {
        if (cur.parts.length) words.push(cur);
        cur = { parts: [] };
      } else if (piece) cur.parts.push({ text: piece, bold: !!seg.bold });
    }
  }
  if (cur.parts.length) words.push(cur);
  return words;
}

function wordW(g: CanvasRenderingContext2D, w: Word) {
  let t = 0;
  for (const p of w.parts) {
    g.font = font(p.bold ? TEXT.desc.boldWeight : TEXT.desc.weight, TEXT.desc.size);
    t += g.measureText(p.text).width;
  }
  return t;
}

/** Greedy wrap into the column's width, as the browser does. */
function wrapDesc(g: CanvasRenderingContext2D): Word[][] {
  g.font = font(TEXT.desc.weight, TEXT.desc.size);
  const space = g.measureText(" ").width;
  const lines: Word[][] = [];
  let line: Word[] = [];
  let w = 0;
  for (const word of descWords()) {
    const ww = wordW(g, word);
    if (line.length && w + space + ww > TEXT.desc.w) {
      lines.push(line);
      line = [];
      w = 0;
    }
    w += (line.length ? space : 0) + ww;
    line.push(word);
  }
  if (line.length) lines.push(line);
  return lines;
}

function paintRight(g: CanvasRenderingContext2D, imgs: Imgs, button: boolean) {
  g.fillStyle = EDITORIAL_LIGHT;
  g.fillRect(0, 0, PAGE_W, PAGE_H);
  for (const c of CROPS) {
    g.save();
    g.beginPath();
    g.rect(c.x, c.y, c.w, c.h);
    g.clip();
    draw(g, imgs[c.key], c.x, c.y, c.w, c.h);
    g.restore();
    inset(g, c.x, c.y, c.w, c.h, c.border, c.color);
  }

  g.textBaseline = "alphabetic";
  g.fillStyle = INK;
  const t = TEXT;
  const lines = wrapDesc(g);
  const btn = t.button;
  const btnH = btn.pad * 2 + btn.lineH;
  const total = t.eyebrow.lineH + t.gap + t.title.lines.length * t.title.lineH + t.gap + lines.length * t.desc.lineH + (button ? t.desc.gap + btnH : 0);
  let y = t.cy - total / 2;

  g.font = font(t.eyebrow.weight, t.eyebrow.size);
  g.fillText(EYEBROW, t.x, y + baseOffset(g, t.eyebrow.lineH));
  y += t.eyebrow.lineH + t.gap;

  g.font = font(t.title.weight, t.title.size);
  const tb = baseOffset(g, t.title.lineH);
  t.title.lines.forEach((l, i) => g.fillText(l, t.x, y + i * t.title.lineH + tb));
  y += t.title.lines.length * t.title.lineH + t.gap;

  // The description: justified in its 390 px column, the last line left-aligned.
  const dx = t.x + t.w - t.desc.w;
  g.font = font(t.desc.weight, t.desc.size);
  const space = g.measureText(" ").width;
  const db = baseOffset(g, t.desc.lineH);
  lines.forEach((line, li) => {
    const natural = line.reduce((s, w) => s + wordW(g, w), 0) + space * (line.length - 1);
    const gap = li < lines.length - 1 && line.length > 1 ? space + (t.desc.w - natural) / (line.length - 1) : space;
    let x = dx;
    for (const w of line) {
      for (const p of w.parts) {
        g.font = font(p.bold ? t.desc.boldWeight : t.desc.weight, t.desc.size);
        g.fillText(p.text, x, y + li * t.desc.lineH + db);
        x += g.measureText(p.text).width;
      }
      x += gap;
    }
  });
  y += lines.length * t.desc.lineH + t.desc.gap;

  if (button) {
    g.font = font(btn.weight, btn.size);
    const tw = g.measureText(btn.label).width;
    const bw = btn.pad * 2 + tw + btn.gap + btn.arrowW;
    g.fillStyle = BUTTON_BG;
    g.fillRect(dx, y, bw, btnH);
    g.fillStyle = BUTTON_INK;
    g.fillText(btn.label, dx + btn.pad, y + btn.pad + baseOffset(g, btn.lineH));
    g.save();
    g.translate(dx + btn.pad + tw + btn.gap, y + (btnH - btn.arrowH) / 2);
    g.fillStyle = ARROW_FILL;
    g.fill(new Path2D(ARROW_PATH));
    g.restore();
  }
}

/** The gutter's shade into the spine, as the HTML has it. */
function paintShade(g: CanvasRenderingContext2D, side: 0 | 1, pageH: number) {
  const x0 = side === 0 ? PAGE_W - SHADE_W : 0;
  const grad = g.createLinearGradient(x0, 0, x0 + SHADE_W, 0);
  for (const p of shadeStops(side)) grad.addColorStop(Math.min(1, Math.max(0, p.at)), p.color);
  g.fillStyle = grad;
  g.fillRect(x0, 0, SHADE_W, pageH);
}

function paintPage(g: CanvasRenderingContext2D, side: 0 | 1, W: number, H: number, imgs: Imgs, button: boolean) {
  const f = W / PAGE_W;
  const pageH = H / f;
  g.setTransform(f, 0, 0, f, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = side === 0 ? BLUEPRINT : EDITORIAL_LIGHT;
  g.fillRect(0, 0, PAGE_W, pageH);
  g.save();
  g.translate(0, (pageH - PAGE_H) / 2);
  g.beginPath();
  g.rect(0, 0, PAGE_W, PAGE_H);
  g.clip();
  if (side === 0) paintLeft(g, imgs);
  else paintRight(g, imgs, button);
  g.restore();
  paintShade(g, side, pageH);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** Draws the three textures (left, right, right without the button): paper first, then the whole design once the pictures and DM Sans are in. */
export async function paintBoeingPages(t: { left: PageTarget; right: PageTarget; plain: PageTarget }, W: number, H: number, touch: () => void): Promise<void> {
  const paint = (imgs: Imgs) => {
    paintPage(t.left.g, 0, W, H, imgs, true);
    paintPage(t.right.g, 1, W, H, imgs, true);
    paintPage(t.plain.g, 1, W, H, imgs, false);
    touch();
  };
  paint({});
  await Promise.all([document.fonts?.load(font(700, 48)).catch(() => []), document.fonts?.load(font(500, 20)).catch(() => []), document.fonts?.load(font(700, 20)).catch(() => [])]);
  paint(await loadAll());
}
