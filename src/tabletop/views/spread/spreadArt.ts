import { drawTitleText } from "../../type/titleCanvas.ts";
import { EDITORIAL_LIGHT, paperColor } from "../../paper.ts";
import { SHADE_W, shadeStops } from "../editorial/editorialShade.ts";
import { loadAll as loadBoeing, paintLeft as paintBoeingLeft, type Imgs as BoeingImgs } from "../boeing/boeingArt.ts";
import { PAGE_W as BOEING_W } from "../boeing/boeingContent.ts";
import { rowBySlug } from "../../workIndex.ts";
import { WX_FONTS, loadRowIcons, paintWorkIndex } from "../workIndexArt.ts";
import { ARROW_PATH, BIND_DESK_PAGE, CONTENT, FH, FW, INK, LEFT_SRC, PRIMARY_LABEL, RIGHT, SECONDARY_LABEL, hasSpread, type SpreadContent, type SpreadSlug } from "./spreadContent.ts";

/**
 * The four project spreads drawn on canvases for the 3D book's page textures, so a page turn into or out of one carries the real design: the
 * same numbers as the HTML (spreadContent.ts, spread.css). The 1238.5 x 1601.16 artboard is centred on the page's own height, as the HTML centres it.
 * `paintLeftPage` also serves the Work index's left page (caseHeroArt drawWorkIndex).
 */

export type PageTarget = { g: CanvasRenderingContext2D };
/** `boxNoGrey` is the file box without its grey folder: once the card has risen out of the box, that folder is the card. */
export type LeftImages = { svg?: HTMLImageElement; svgNoCoins?: HTMLImageElement; card?: HTMLImageElement; box?: HTMLImageElement; boxNoGrey?: HTMLImageElement; boeing?: BoeingImgs; icon?: HTMLImageElement | null };

/**
 * Whether Bind Desk's card is out of its box, as the visitor last saw it (fx/card.ts sets it). The 3D book's Bind Desk left page follows it: while
 * the page turns in, the card is still the grey folder in the box (so the picture never shows before it rises); once it has risen, the book (and
 * the case-study page's book) shows it risen, as the spread was left.
 */
let cardUp = false;
const cardUpListeners = new Set<() => void>();
export function bindDeskCardUp(): boolean {
  return cardUp;
}
export function setBindDeskCardUp(up: boolean): void {
  if (up === cardUp) return;
  cardUp = up;
  cardUpListeners.forEach((f) => f());
}

/**
 * Whether Billy & Buddy's coins are in the jar, as the visitor last saw them (fx/coinFall.ts sets it once the arrival pour has played). While
 * the page turns in the 3D book shows the empty jar (the coins pour in only after); once poured, the book (and the case-study page's book)
 * shows the jar with the coins at their rest places.
 */
let billyCoinsIn = false;
export function billyCoinsAreIn(): boolean {
  return billyCoinsIn;
}
export function setBillyCoinsIn(inJar: boolean): void {
  if (inJar === billyCoinsIn) return;
  billyCoinsIn = inJar;
  cardUpListeners.forEach((f) => f());
}

/** left.svg minus its thirteen coin groups (Figma "Group 3" to "Group 15"): the empty jar. */
async function loadBillyNoCoins(src: string): Promise<HTMLImageElement | null> {
  try {
    const text = await (await fetch(src)).text();
    const cut = text.replace(/<g id="Group (?:[3-9]|1[0-5])">[\s\S]*?<\/g>\s*/g, "");
    if (cut === text) return null;
    return await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(cut));
  } catch {
    return null;
  }
}

/** box.svg minus the grey folder (the path filled by its grey gradient, paint5), as a picture. */
async function loadBoxNoGrey(src: string): Promise<HTMLImageElement | null> {
  try {
    const text = await (await fetch(src)).text();
    const cut = text.replace(/<path[^>]*fill="url\(#paint5_linear_0_21\)"[^>]*\/>/, "");
    if (cut === text) return null;
    return await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(cut));
  } catch {
    return null;
  }
}

const FACE = `"DM Sans", ui-sans-serif, system-ui, sans-serif`;
const TITLE_FACE = `"Funnel Display", "DM Sans", ui-sans-serif, system-ui, sans-serif`;
const font = (weight: number, size: number, face = FACE) => `${weight} ${size}px ${face}`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

const leftCache = new Map<SpreadSlug, Promise<LeftImages>>();

/** The pictures one left page needs (cached: a spread's textures and the index's page share them). */
export function loadLeftImages(slug: SpreadSlug): Promise<LeftImages> {
  let p = leftCache.get(slug);
  if (!p) {
    p = (async (): Promise<LeftImages> => {
      if (slug === "billy-and-buddy") {
        const [svg, svgNoCoins] = await Promise.all([loadImage(LEFT_SRC[slug]), loadBillyNoCoins(LEFT_SRC[slug])]);
        return { svg: svg ?? undefined, svgNoCoins: svgNoCoins ?? undefined };
      }
      if (slug === "solace") return { svg: (await loadImage(LEFT_SRC[slug])) ?? undefined };
      if (slug === "bind-desk") {
        const [card, box, boxNoGrey] = await Promise.all([loadImage(BIND_DESK_PAGE.poster), loadImage(BIND_DESK_PAGE.boxSrc), loadBoxNoGrey(BIND_DESK_PAGE.boxSrc)]);
        return { card: card ?? undefined, box: box ?? undefined, boxNoGrey: boxNoGrey ?? undefined };
      }
      return { boeing: await loadBoeing() };
    })();
    leftCache.set(slug, p);
  }
  return p;
}

const ready = (im?: HTMLImageElement) => !!im && im.naturalWidth > 0;

/**
 * The Work index's live left page, copied when View Case-study is clicked (WorkSpread), so the case hero shows it as the visitor left it: Billy &
 * Buddy's coins settle wherever they fell, and no fixed drawing has them there. Inline SVG only (Billy & Buddy, Greenera).
 */
const snaps = new Map<string, HTMLImageElement>();
const repaints = new Map<string, () => void>();
export function snapshotLeftPage(slug: string, svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(FW));
  copy.setAttribute("height", String(FH));
  copy.removeAttribute("style");
  copy.removeAttribute("class");
  // What the stylesheet hides, the copy must hide itself (spread.css: Greenera's colour layer waits under its white bottles).
  copy.querySelectorAll<SVGElement>(".gr-colour").forEach((n) => n.setAttribute("opacity", "0"));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    snaps.set(slug, img);
    repaints.get(slug)?.();
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

/** A left page in its own 1238.5 x 1601.16 frame (the context's origin is the frame's top left). */
export function paintLeftPage(g: CanvasRenderingContext2D, slug: SpreadSlug, imgs: LeftImages, withCard = false) {
  g.fillStyle = paperColor(slug, "left");
  g.fillRect(0, 0, FW, FH);
  if (slug === "solace" || slug === "billy-and-buddy") {
    // Billy & Buddy: the jar is empty until its coins have poured in (withCard stands for "the coins are in", as it does for Bind Desk's card).
    const snap = snaps.get(slug);
    const pic = snap ?? (slug === "billy-and-buddy" && !withCard ? imgs.svgNoCoins : imgs.svg);
    if (ready(pic)) g.drawImage(pic!, 0, 0, FW, FH);
  } else if (slug === "bind-desk") {
    // The card shows only once it has risen (see cardUp above). Before that the box's own grey folder stands for it.
    const up = withCard && ready(imgs.card) && ready(imgs.boxNoGrey);
    if (up) {
      const c = BIND_DESK_PAGE.card;
      const x = (FW - c.w) / 2;
      const y = FH / 2 + c.centreOffset - c.h / 2;
      g.save();
      g.beginPath();
      g.roundRect(x, y, c.w, c.h, c.r);
      g.clip();
      g.fillStyle = EDITORIAL_LIGHT;
      g.fillRect(x, y, c.w, c.h);
      g.drawImage(imgs.card!, x, y, c.w, c.h);
      g.restore();
    }
    const b = BIND_DESK_PAGE.box;
    const boxImg = up ? imgs.boxNoGrey : imgs.box;
    if (ready(boxImg)) g.drawImage(boxImg!, b.x, b.y, b.w, b.h);
  } else {
    // Boeing's collage was drawn on an 864 wide frame.
    g.save();
    const k = FW / BOEING_W;
    g.scale(k, k);
    paintBoeingLeft(g, imgs.boeing ?? {});
    g.restore();
  }
}

/* ---------- The shared right page ---------- */

type Pen = CanvasRenderingContext2D;

/**
 * A face at a size, as the HTML sets it. DM Sans on this page runs at its default optical size (opsz 14, `font-optical-sizing: none` in spread.css),
 * as in the Figma, whose wraps it then reproduces. Canvas has no such switch (it sizes the axis to the font's px), so DM Sans is set at 14 px and
 * the context scaled by `k = size / 14` for measuring and drawing; Funnel Display has no optical axis and is set as it is (k = 1).
 */
type Face = { k: number };
function setFont(g: Pen, weight: number, size: number, title = false): Face {
  if (title) {
    g.font = font(weight, size, TITLE_FACE);
    return { k: 1 };
  }
  g.font = font(weight, 14);
  return { k: size / 14 };
}
const width = (g: Pen, f: Face, text: string) => g.measureText(text).width * f.k;
function put(g: Pen, f: Face, text: string, x: number, y: number) {
  g.save();
  g.translate(x, y);
  g.scale(f.k, f.k);
  g.fillText(text, 0, 0);
  g.restore();
}

/** Baseline offset from a line box's top, as CSS centres the glyphs' ascent and descent in it. */
function baseOffset(g: Pen, f: Face, lineH: number) {
  const m = g.measureText("Hg");
  const a = m.fontBoundingBoxAscent * f.k;
  const d = m.fontBoundingBoxDescent * f.k;
  return (lineH - (a + d)) / 2 + a;
}

/** Greedy wrap into `maxW`, as the browser does for text with spaces. */
function wrapText(g: Pen, f: Face, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (line && width(g, f, t) > maxW) {
      lines.push(line);
      line = word;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function drawButton(g: Pen, x: number, y: number, label: string, bg: string, ink: string): number {
  const b = RIGHT.btn;
  const f = setFont(g, b.weight, b.size);
  const tw = width(g, f, label);
  const w = b.padX * 2 + tw + b.gap + b.arrowW;
  const h = b.padY * 2 + b.lineH;
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  g.fillStyle = ink;
  put(g, f, label, x + b.padX, y + b.padY + baseOffset(g, f, b.lineH));
  g.save();
  g.translate(x + b.padX + tw + b.gap, y + (h - b.arrowH) / 2);
  g.fill(new Path2D(ARROW_PATH));
  g.restore();
  return w;
}

/** The right page in its 1238.5 x 1601.16 frame, centred on `pageH`. `buttons` false leaves the buttons' room empty (the page under the real case hero). */
export function paintRightPage(g: Pen, c: SpreadContent, pageH: number, buttons: boolean) {
  const R = RIGHT;
  g.fillStyle = EDITORIAL_LIGHT;
  g.fillRect(0, 0, FW, pageH);
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  const colW = FW - 2 * R.pad;
  const tf = setFont(g, R.title.weight, R.title.size, true);
  const titleLines = c.title.flatMap((p) => wrapText(g, tf, p, colW));
  const df = setFont(g, R.desc.weight, R.desc.size);
  const descLines = wrapText(g, df, c.description, colW);
  const btnH = R.btn.padY * 2 + R.btn.lineH;
  const total = R.row.lineH + R.gap + titleLines.length * R.title.lineH + R.gap + descLines.length * R.desc.lineH + R.descGap + btnH;
  let y = (pageH - total) / 2;

  g.fillStyle = INK;
  const ef = setFont(g, R.row.eyebrowWeight, R.row.size);
  put(g, ef, c.eyebrow, R.pad, y + baseOffset(g, ef, R.row.lineH));
  const rf = setFont(g, R.row.dateWeight, R.row.size);
  put(g, rf, c.date, FW - R.pad - width(g, rf, c.date), y + baseOffset(g, rf, R.row.lineH));
  y += R.row.lineH + R.gap;

  setFont(g, R.title.weight, R.title.size, true);
  const tb = baseOffset(g, tf, R.title.lineH);
  titleLines.forEach((l, i) => put(g, tf, l, R.pad, y + i * R.title.lineH + tb));
  y += titleLines.length * R.title.lineH + R.gap;

  // The description, justified to the column; the last line is left-aligned.
  setFont(g, R.desc.weight, R.desc.size);
  const space = width(g, df, " ");
  const db = baseOffset(g, df, R.desc.lineH);
  descLines.forEach((line, li) => {
    const words = line.split(" ");
    const last = li === descLines.length - 1;
    const gap = !last && words.length > 1 ? space + (colW - width(g, df, line)) / (words.length - 1) : space;
    let x = R.pad;
    for (const w of words) {
      put(g, df, w, x, y + li * R.desc.lineH + db);
      x += width(g, df, w) + gap;
    }
  });
  y += descLines.length * R.desc.lineH + R.descGap;

  if (buttons) {
    const w = drawButton(g, R.pad, y, PRIMARY_LABEL, c.primary.bg, c.primary.ink);
    if (c.prototype) drawButton(g, R.pad + w + R.btn.rowGap, y, SECONDARY_LABEL, c.secondary.bg, c.secondary.ink);
  }
}

/* ---------- The Work index with a row open ---------- */

/**
 * The right page as the Work spread shows it with `slug`'s row open (WorkSpread.tsx, workSpread.css): the page a case study's hero shrinks the
 * book into, so it is the spread as it was clicked. Drawn by views/workIndexArt.ts, which mirrors the CSS number for number (frame px, the page
 * 1238.5 wide, `pageH` tall); `icon` is the row's sticker, once loaded.
 */
export function paintIndexPage(g: Pen, open: string, pageH: number, icon?: HTMLImageElement | null) {
  paintWorkIndex(g, pageH, open, { icon });
}

const iconCache = new Map<string, Promise<HTMLImageElement | null>>();
/** A Work row's sticker (`/assets/work/icons/*.svg`), loaded once. */
function loadRowIcon(slug: string): Promise<HTMLImageElement | null> {
  const src = rowBySlug(slug)?.icon;
  if (!src) return Promise.resolve(null);
  let p = iconCache.get(src);
  if (!p) {
    p = new Promise((done) => {
      const im = new Image();
      im.onload = () => done(im);
      im.onerror = () => done(null);
      im.src = src;
    });
    iconCache.set(src, p);
  }
  return p;
}

/* ---------- Pages ---------- */

/** The gutter's shade into the spine, as the HTML has it (the band scales with the page). */
function paintShade(g: Pen, side: 0 | 1, pageH: number) {
  const band = SHADE_W * (FW / 864);
  const x0 = side === 0 ? FW - band : 0;
  const grad = g.createLinearGradient(x0, 0, x0 + band, 0);
  for (const p of shadeStops(side)) grad.addColorStop(Math.min(1, Math.max(0, p.at)), p.color);
  g.fillStyle = grad;
  g.fillRect(x0, 0, band, pageH);
}

function paintPage(g: Pen, slug: SpreadSlug, side: 0 | 1, W: number, H: number, imgs: LeftImages, buttons: boolean) {
  const f = W / FW;
  const pageH = H / f;
  g.setTransform(f, 0, 0, f, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = paperColor(slug, side === 0 ? "left" : "right");
  g.fillRect(0, 0, FW, pageH);
  if (side === 0) {
    g.save();
    g.translate(0, (pageH - FH) / 2);
    g.beginPath();
    g.rect(0, 0, FW, FH);
    g.clip();
    // These pages are only the case hero's now (projects open on the Work spread), and an open row's left page has always finished its effect
    // by the time View Case-study is clicked: the card risen, the coins in the jar.
    paintLeftPage(g, slug, imgs, slug === "bind-desk" || slug === "billy-and-buddy" || cardUp || billyCoinsIn);
    g.restore();
  } else {
    // The Work index with this project's row open: projects open in place on the Work spread now, so this is the page their case study's hero shows.
    if (rowBySlug(slug)) paintIndexPage(g, slug, pageH, imgs.icon);
    else paintRightPage(g, CONTENT[slug], pageH, buttons);
  }
  paintShade(g, side, pageH);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** Loads the fonts the right page needs. */
export function loadSpreadFonts(): Promise<unknown> {
  const R = RIGHT;
  return Promise.all(
    [font(R.title.weight, R.title.size, TITLE_FACE), font(R.row.eyebrowWeight, 14), font(R.row.dateWeight, 14), font(R.desc.weight, 14), font(R.btn.weight, 14), ...WX_FONTS].map((f) => document.fonts?.load(f).catch(() => [])),
  );
}

/** Draws a project's three textures (left, right, right without the buttons): paper first, then the whole design once the pictures and fonts are in. */
export async function paintSpreadPages(slug: string, t: { left: PageTarget; right: PageTarget; plain: PageTarget }, W: number, H: number, touch: () => void): Promise<void> {
  if (!hasSpread(slug)) return;
  let imgs: LeftImages = {};
  // The right page carries its buttons everywhere, the case-study page's book included ("plain" is the same page now): the book there shows the
  // spread just as it was left.
  const paint = () => {
    paintPage(t.left.g, slug, 0, W, H, imgs, true);
    paintPage(t.right.g, slug, 1, W, H, imgs, true);
    paintPage(t.plain.g, slug, 1, W, H, imgs, true);
    touch();
  };
  paint();
  if (slug === "bind-desk" || slug === "billy-and-buddy") cardUpListeners.add(paint);
  repaints.set(slug, paint);
  const [loaded, , icon] = await Promise.all([loadLeftImages(slug), loadSpreadFonts(), loadRowIcon(slug), loadRowIcons()]);
  imgs = { ...loaded, icon };
  paint();
}
