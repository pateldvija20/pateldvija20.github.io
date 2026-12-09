import { Children, isValidElement, type ReactNode } from "react";
import * as THREE from "three";
import { PAGE_COLOR } from "../bookPose.ts";
import { PILL_F, PILL_LH, PILL_ML, PILL_MT, PILL_PAD_B, PILL_PAD_T, PILL_PAD_X, ROW_H, SIDE_PAD, TITLE_F, TITLE_TOP, footTop, rowTop } from "../views/titleSlide.ts";
import { WORK_ROWS, rowBySlug } from "../workIndex.ts";
import { PAGE_TILE_H, SCATTER, TITLE, tileSize } from "../playgroundLayout.ts";
import {
  ABOUT_HEADING,
  ABOUT_INTRO,
  ABOUT_PHOTOS as AP,
  HOW_I_WORK,
  OFF_THE_CLOCK,
  WHAT_I_STUDIED,
  WHERE_IVE_BEEN,
  type AboutBlock,
  type AboutPhoto,
} from "../views/aboutCopy.ts";

/**
 * The case's two page textures for the open book's hero pages: the hero image on the left, the title, tag and short description on
 * the right, set in the case study's own type (Roboto Slab title, DM Sans text, DM Mono tag) on the cool page white. Drawn once
 * per case on a canvas (the image and the fonts arrive later and redraw it). All of the words come from the case's own data:
 * the project's title, year and type, the Work index's tag, and the first sentence of its TL;DR.
 */

const INK = "#18191a";
const MUTED = "#626262";
const DESIGN_W = 578; // the open page's width in CSS px at the reading size; every measurement below is in these px
const TEX_W = 1280;

export type HeroContent = {
  title: string;
  tag: string;
  year: string;
  lede: string;
  heroSrc: string;
  heroBg: string;
  heroClip: string;
  aspect: number;
};

/** `rightPlain` is the right page without the drawn "Read the case study" pill, for when the real case-study hero shows (no button there). */
type Pair = { left: THREE.CanvasTexture; right: THREE.CanvasTexture; rightPlain: THREE.CanvasTexture };
const cache = new Map<string, Pair>();
/** Pairs that are fully drawn, and those already sent to the graphics card. */
const ready = new Set<Pair>();
const uploaded = new Set<Pair>();

/** All the text inside a React node, as the page shows it. */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

/** The TL;DR band's highlighted statement: the first paragraph of the case's "tldr" section. */
function ledeOf(sections: { id: string; children?: ReactNode }[] | undefined): string {
  const band = sections?.find((s) => s.id === "tldr")?.children;
  if (!isValidElement(band)) return "";
  const first = Children.toArray((band.props as { children?: ReactNode }).children).find((k) => isValidElement(k) && k.type === "p");
  return first ? textOf(first).replace(/\s+/g, " ").trim() : "";
}

/** The words and art of a case's hero pages (also what the phone sheet's project page shows). Null for an unknown slug. */
export async function heroContentFor(slug: string): Promise<HeroContent | null> {
  const [{ PROJECTS, cardImage }, { sectionsFor }] = await Promise.all([import("../caseStudy/projects"), import("../caseStudy/caseStudySections")]);
  const p = PROJECTS.find((x) => x.slug === slug);
  if (!p) return null;
  return {
    title: p.title ?? p.name,
    tag: rowBySlug(slug)?.tag ?? p.type ?? "",
    year: p.year ?? "",
    lede: ledeOf(sectionsFor(slug)),
    heroSrc: cardImage(p),
    heroBg: p.heroBg ?? "",
    heroClip: p.heroClip ?? "",
    aspect: p.heroAspect ?? 0.65,
  };
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (line && g.measureText(t).width > maxW) {
      out.push(line);
      line = word;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function blank(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, w, h);
  return { c, g };
}

/** Baseline offset from the middle of a line box of height `lh`, for the current font (CSS centres the glyphs' ascent + descent in it). */
function lineBase(g: CanvasRenderingContext2D, lh: number) {
  const m = g.measureText("Hg");
  const a = m.fontBoundingBoxAscent;
  const d = m.fontBoundingBoxDescent;
  return -lh / 2 + (lh - (a + d)) / 2 + a;
}

function setLetterSpacing(g: CanvasRenderingContext2D, px: number) {
  (g as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function drawRight(g: CanvasRenderingContext2D, W: number, H: number, c: HeroContent, pill = true) {
  const f = W / DESIGN_W;
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, W, H);
  g.textBaseline = "alphabetic";
  const left = 46 * f;
  const right = W - 46 * f; // the right margin: the left margin's, so the text block is centred on the page
  let y = 56 * f; // the top margin: the left page's bottom margin for its hero (56)

  // The tag, in the small outlined pill the index gives it, and the year in the case's own mono caps.
  g.font = `400 ${12 * f}px "DM Mono", monospace`;
  setLetterSpacing(g, 0.4 * f);
  const label = c.tag.toUpperCase();
  const pw = g.measureText(label).width + 24 * f;
  const ph = 26 * f;
  if (label) {
    g.strokeStyle = INK;
    g.lineWidth = 1.2 * f;
    g.beginPath();
    g.roundRect(left, y, pw, ph, ph / 2);
    g.stroke();
    g.fillStyle = INK;
    g.fillText(label, left + 12 * f, y + ph / 2 + 4.2 * f);
  }
  if (c.year) {
    g.fillStyle = MUTED;
    g.fillText(c.year, left + (label ? pw + 14 * f : 0), y + ph / 2 + 4.2 * f);
  }
  setLetterSpacing(g, 0);
  y += ph + 34 * f;

  // The title: Roboto Slab, as the case study sets its own.
  g.fillStyle = INK;
  g.font = `400 ${34 * f}px "Roboto Slab", Georgia, serif`;
  setLetterSpacing(g, 0.5 * f);
  const lines = wrap(g, c.title, right - left);
  y += 30 * f;
  for (const l of lines) {
    g.fillText(l, left, y);
    y += 39 * f;
  }
  setLetterSpacing(g, 0);

  // The short description, DM Sans body.
  y += 6 * f;
  g.font = `400 ${16 * f}px "DM Sans", ui-sans-serif, system-ui, sans-serif`;
  g.fillStyle = INK;
  for (const l of wrap(g, c.lede, right - left)) {
    g.fillText(l, left, y + 16 * f);
    y += 24 * f;
  }
  if (pill) drawReadPill(g, W, H);
}

/** The page's width in the HTML views' design px (the Work spread's bled width over two), and its height: the 3D page's own. */
export const PAGE_H_DP = 1.136 * 575;
const SPREAD_H_DP = 621;
const SPREAD_W_DP = 989;
const BLEED_DP = 0.0295 * SPREAD_W_DP;

/** The "Read the case study" button as the HTML draws it (right 118, bottom 34 on the right page, ink pill), so the turning leaf carries it. The real button lies exactly over it. */
function drawReadPill(g: CanvasRenderingContext2D, W: number, H: number) {
  const pw = PAGE_H_DP / (H / W);
  const f = W / pw;
  const oy = (PAGE_H_DP - SPREAD_H_DP) / 2;
  g.save();
  g.setTransform(f, 0, 0, f, 0, oy * f);
  g.textBaseline = "alphabetic";
  setLetterSpacing(g, 0);
  g.font = `600 15px "DM Sans", ui-sans-serif, system-ui, sans-serif`;
  const label = "Read the case study";
  const gap = 0.35 * 15;
  const tw = g.measureText(label).width;
  const aw = g.measureText("\u2197").width;
  const bw = 40 + tw + gap + aw;
  const bh = 42;
  const x = pw - 118 - bw;
  const y = SPREAD_H_DP - 34 - bh;
  g.fillStyle = "#212121";
  g.beginPath();
  g.roundRect(x, y, bw, bh, bh / 2);
  g.fill();
  g.fillStyle = PAGE_COLOR;
  const base = y + bh / 2 + lineBase(g, 15);
  g.fillText(label, x + 20, base);
  g.fillText("\u2197", x + 20 + tw + gap, base);
  g.restore();
}

function drawLeft(g: CanvasRenderingContext2D, W: number, H: number, c: HeroContent, img: HTMLImageElement | null) {
  const f = W / DESIGN_W;
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, W, H);
  // The hero, low on the page and toward the spine (the sketch's orange box), on its own backdrop colour.
  const bw = DESIGN_W * 0.8 * f;
  const bh = bw * c.aspect;
  const bx = W - 44 * f - bw;
  const by = H - 56 * f - bh;
  g.save();
  g.beginPath();
  g.roundRect(bx, by, bw, bh, 8 * f);
  g.clip();
  g.fillStyle = c.heroBg || "#ECEEF2";
  g.fillRect(bx, by, bw, bh);
  if (img && img.naturalWidth > 0) {
    // The art is clipped to its product window, as the case page's own hero does (`inset(t r b l round ...)`).
    const m = /inset\(\s*([\d.]+)%\s+([\d.]+)%\s+([\d.]+)%\s+([\d.]+)%(?:\s+round\s+([\d.]+)%(?:\s*\/\s*([\d.]+)%)?)?/.exec(c.heroClip);
    if (m) {
      const [t, r, b, l] = [1, 2, 3, 4].map((i) => parseFloat(m[i]) / 100);
      const rx = ((parseFloat(m[5] ?? "0") || 0) / 100) * bw;
      const ry = ((parseFloat(m[6] ?? m[5] ?? "0") || 0) / 100) * bh;
      g.beginPath();
      g.roundRect(bx + l * bw, by + t * bh, bw * (1 - l - r), bh * (1 - t - b), [Math.max(rx, ry)]);
      g.clip();
    }
    // Cover the box without distorting the art.
    const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    const dw = img.naturalWidth * k;
    const dh = img.naturalHeight * k;
    g.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
  }
  g.restore();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}


/* ---------- The sections' own pages: the Work index, Playground and About, drawn static so a page turn to or from them carries real pages ---------- */

export const SECTION_KEYS = ["section:work", "section:playground", "section:about"] as const;
export const isSectionKey = (k: string) => k.startsWith("section:");
const INK_HTML = "#212121";
/** The ink of the About captions: 65% over the page. */
const CAPTION = "rgba(33,33,33,0.65)";

type Fonts = { ready: Promise<unknown> };
const fontsFor = (list: string[]): Fonts => ({ ready: Promise.all(list.map((f) => document.fonts?.load(f).catch(() => []))) });

/** Baseline of the first line of a block whose line box is `lh` tall, from the block's top, for the current font. */
function topBase(g: CanvasRenderingContext2D, lh: number) {
  return lineBase(g, lh) + lh / 2;
}

function textLines(g: CanvasRenderingContext2D, lines: string[], x: number, top: number, lh: number) {
  const b = topBase(g, lh);
  lines.forEach((l, i) => g.fillText(l, x, top + i * lh + b));
  return lines.length * lh;
}

// ---- Work index ----
const WS_W = SPREAD_W_DP * (1 + 2 * 0.0295);

function drawWorkIndex(g: CanvasRenderingContext2D) {
  // The resting index (WorkSpread.tsx, workSpread.css), so a page turn carries the same page: the right page only, every title one size
  // (--f 11.4cqw of the page, TITLE_F), rows stacked up from the top rule of a plain footer strip at the page's bottom (titleSlide.ts: ROW_H high,
  // ROW_H - OVERLAP apart, so the row below covers the foot of the title above), long titles cut at the page edge (they slide only when hovered).
  // The left page is plain paper (the preview box is empty at rest); no emoji (they wait hidden below their rows until hovered). The line starts TITLE_TOP down the row, under the 1px rule.
  const PW = WS_W / 2;
  const X0 = PW; // the right page's left edge (the spine)
  const F = TITLE_F * PW;
  const H = ROW_H * F;
  const TOP = TITLE_TOP * F;
  const FONT = (px: number) => `400 ${px}px "Inter Tight", "Helvetica Neue", Arial, sans-serif`;
  // The rows end on the 3D page's own bottom edge, which lies PAGE_H_DP - SPREAD_H_DP below the spread area's (as the HTML box, which bleeds
  // out vertically by the same): work in page px, the page's top at 0.
  const oy = (PAGE_H_DP - SPREAD_H_DP) / 2;
  g.save();
  g.translate(0, -oy);
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, WS_W, PAGE_H_DP);
  g.textBaseline = "alphabetic";
  const n = WORK_ROWS.length;
  const foot = footTop(PAGE_H_DP, F); // the footer strip's top rule; the rows end on it
  g.save();
  g.beginPath();
  g.rect(X0, 0, PW, PAGE_H_DP);
  g.clip();
  // Top to bottom, so each row paints over the foot of the one above; the last row's foot is the page's foot.
  WORK_ROWS.forEach((r, i) => {
    const y = rowTop(i, n, foot, F);
    g.fillStyle = PAGE_COLOR;
    g.fillRect(X0, y, PW, H);
    g.fillStyle = INK_HTML;
    g.fillRect(X0, y, PW, 1);
    g.save();
    g.beginPath();
    g.rect(X0, y, PW, H);
    g.clip();
    g.font = FONT(F);
    const lineTop = y + 1 + TOP;
    setLetterSpacing(g, -0.012 * F);
    const title = r.title.toUpperCase();
    g.fillText(title, X0 + SIDE_PAD * F, lineTop + topBase(g, F));
    const tw = g.measureText(title).width;
    setLetterSpacing(g, 0);
    // The pill (titleSlide.ts PILL_*): padding PILL_PAD_T / _X / _B of its own font, a 1px ink border, margins PILL_MT / PILL_ML of the same.
    const pf = PILL_F * F;
    g.font = FONT(pf);
    const w = g.measureText(r.tag).width + 2 * PILL_PAD_X * pf + 2;
    const ph = (PILL_LH + PILL_PAD_T + PILL_PAD_B) * pf + 2;
    const px = X0 + SIDE_PAD * F + tw + PILL_ML * pf;
    const py = lineTop + PILL_MT * pf;
    g.strokeStyle = INK_HTML;
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(px + 0.5, py + 0.5, w - 1, ph - 1, ph / 2);
    g.stroke();
    g.fillText(r.tag, px + 1 + PILL_PAD_X * pf, py + 1 + PILL_PAD_T * pf + topBase(g, PILL_LH * pf));
    g.restore();
  });
  // The footer strip: the page's paper under a 1px ink rule, no text.
  g.fillStyle = PAGE_COLOR;
  g.fillRect(X0, foot, PW, PAGE_H_DP - foot);
  g.fillStyle = INK_HTML;
  g.fillRect(X0, foot, PW, 1);
  g.restore();
  g.restore();
}

// ---- Playground ----
function drawPlayground(g: CanvasRenderingContext2D, pieces: { id: string; ratio: number; interactive?: boolean }[]) {
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, SPREAD_W_DP, SPREAD_H_DP);
  const grad = g.createLinearGradient(SPREAD_W_DP / 2 - 1, 0, SPREAD_W_DP / 2 + 1, 0);
  grad.addColorStop(0, "rgba(33,33,33,0.12)");
  grad.addColorStop(1, "rgba(33,33,33,0.04)");
  g.fillStyle = grad;
  g.fillRect(SPREAD_W_DP / 2 - 1, 0, 2, SPREAD_H_DP);
  for (const s of SCATTER) {
    const p = pieces.find((x) => x.id === s.id);
    if (!p) continue;
    const sz = tileSize(p.ratio, PAGE_TILE_H);
    g.save();
    g.translate(s.x, s.y);
    g.rotate((s.rot * Math.PI) / 180);
    g.fillStyle = p.interactive ? "#e2631b" : INK_HTML;
    g.beginPath();
    g.roundRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h, 3);
    g.fill();
    g.restore();
  }
  g.save();
  g.translate(TITLE.x, TITLE.y);
  g.rotate((TITLE.rot * Math.PI) / 180);
  g.font = `700 104px "Caveat", "Cabin Sketch", cursive`;
  setLetterSpacing(g, 0.01 * 104);
  g.fillStyle = "#e2631b";
  g.textBaseline = "alphabetic";
  g.textAlign = "center";
  g.fillText("Playground", 0, lineBase(g, 104));
  g.restore();
  setLetterSpacing(g, 0);
}

// ---- About ----
const AB_CW = SPREAD_W_DP / 2 - 78; // the left page's text width (padding 40 + 38)
/** The right page's right padding: the left page's (38), as the HTML's .ab-page padding gives both pages. */
export const AB_RIGHT_PAD = 38;
const AB_RW = SPREAD_W_DP / 2 - 40 - AB_RIGHT_PAD; // the right page's text width
const SERIF = `"Roboto Slab", Georgia, serif`;
const SANS = `"DM Sans", ui-sans-serif, system-ui, sans-serif`;
const MONO = `"DM Mono", ui-monospace, monospace`;
type Imgs = Map<string, HTMLImageElement | null>;

/** Word wrap as CSS does it: at spaces, and after a hyphen. */
function wrapCss(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const pieces = word.match(/[^-]+-?|-/g) ?? [word];
    pieces.forEach((piece, i) => {
      const t = line ? (i === 0 ? `${line} ${piece}` : `${line}${piece}`) : piece;
      if (line && g.measureText(t).width > maxW) {
        out.push(line);
        line = piece;
      } else line = t;
    });
  }
  if (line) out.push(line);
  return out;
}

function drawBlock(g: CanvasRenderingContext2D, b: AboutBlock, x: number, y: number, w: number): number {
  g.fillStyle = INK_HTML;
  g.font = `500 14px ${SERIF}`;
  let h = textLines(g, [b.heading], x, y, 16.8);
  g.font = `400 12.5px ${SANS}`;
  for (const t of b.body) {
    h += 5;
    h += textLines(g, wrapCss(g, t, w), x, y + h, 18.75);
  }
  return h;
}
function blockHeight(g: CanvasRenderingContext2D, b: AboutBlock, w: number) {
  g.font = `400 12.5px ${SANS}`;
  return 16.8 + b.body.reduce((a, t) => a + 5 + wrapCss(g, t, w).length * 18.75, 0);
}

function drawPhoto(g: CanvasRenderingContext2D, p: AboutPhoto, imgs: Imgs, x: number, y: number, w: number, ratio: number): number {
  const h = w / ratio;
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 3);
  g.clip();
  g.fillStyle = "rgba(33,33,33,0.08)";
  g.fillRect(x, y, w, h);
  const img = imgs.get(p.src);
  if (img && img.naturalWidth > 0) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    g.drawImage(img, x + (w - img.naturalWidth * k) / 2, y + (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  }
  g.restore();
  let total = h;
  if (p.caption) {
    g.fillStyle = CAPTION;
    g.font = `500 11px ${MONO}`;
    total += 4 + textLines(g, [p.caption], x, y + h + 4, 13.2);
  }
  return total;
}
const photoHeight = (p: AboutPhoto, w: number, ratio: number) => w / ratio + (p.caption ? 4 + 13.2 : 0);

function drawAbout(g: CanvasRenderingContext2D, imgs: Imgs) {
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, SPREAD_W_DP, SPREAD_H_DP);
  g.textBaseline = "alphabetic";
  setLetterSpacing(g, 0);
  const GAP = 13;
  // Left page: padding 34 top, 40 left.
  let x = 40;
  let y = 34;
  g.fillStyle = INK_HTML;
  g.font = `400 24px ${SERIF}`;
  y += textLines(g, [ABOUT_HEADING], x, y, 27.6) + GAP;
  g.font = `400 12.5px ${SANS}`;
  y += textLines(g, wrapCss(g, ABOUT_INTRO, AB_CW), x, y, 18.75) + GAP;
  // Row 2: photo (138) + the stack.
  const sw = AB_CW - 138 - 14;
  const ph = drawPhoto(g, AP.me, imgs, x, y, 138, 4 / 5);
  const a = drawBlock(g, HOW_I_WORK, x + 152, y, sw);
  const b = drawBlock(g, OFF_THE_CLOCK, x + 152, y + a + 12, sw);
  y += Math.max(ph, a + 12 + b) + GAP;
  // Row 3: two photos.
  const tw = (AB_CW - 14) / 2;
  const h1 = drawPhoto(g, AP.desk, imgs, x, y, tw, 4 / 3);
  drawPhoto(g, AP.kayak, imgs, x + tw + 14, y, tw, 4 / 3);
  void h1;
  // Right page: the same padding as the left (40 left, 34 top, 38 right).
  x = SPREAD_W_DP / 2 + 40;
  y = AB_RIGHT_TOP;
  y += drawBlock(g, WHERE_IVE_BEEN, x, y, AB_RW) + GAP;
  const bw = AB_RW - 128 - 14;
  const wh = drawBlock(g, WHAT_I_STUDIED, x, y, bw);
  const gh = drawPhoto(g, AP.grad, imgs, x + bw + 14, y, 128, 3 / 4);
  y += Math.max(wh, gh) + GAP;
  const cw = (AB_RW - 20) / 3;
  drawPhoto(g, AP.wall, imgs, x, y, cw, AB_SQUARE);
  drawPhoto(g, AP.stadium, imgs, x + cw + 10, y, cw, AB_SQUARE);
  drawPhoto(g, AP.cat, imgs, x + 2 * (cw + 10), y, cw, AB_SQUARE);
}
void blockHeight;
void photoHeight;

/** The right About page's top padding: the left page's (34), as the HTML's .ab-page padding gives both pages. */
export const AB_RIGHT_TOP = 34;
/** The right page's three photos' ratio (width over height). */
export const AB_SQUARE = 4 / 3;

function loadSectionImages(): Promise<Imgs> {
  const srcs = Object.values(AP).map((p) => p.src);
  return Promise.all(srcs.map(async (s) => [s, await loadImage(s)] as const)).then((e) => new Map(e));
}

/** Draws one page (left or right) of a section's spread onto a texture canvas: the spread is laid out in the HTML views' design px, then placed as the 3D page frames it. */
function paintSection(key: string, side: "left" | "right", L: ReturnType<typeof blank>, W: number, H: number, draw: (g: CanvasRenderingContext2D) => void) {
  const g = L.g;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = PAGE_COLOR;
  g.fillRect(0, 0, W, H);
  const pw = PAGE_H_DP / (H / W);
  const f = W / pw;
  const spine = key === "section:work" ? WS_W / 2 : SPREAD_W_DP / 2;
  const tx = side === "left" ? pw - spine : -spine;
  const ty = (PAGE_H_DP - SPREAD_H_DP) / 2;
  g.setTransform(f, 0, 0, f, tx * f, ty * f);
  g.save();
  draw(g);
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.textAlign = "start";
  void BLEED_DP;
}

async function buildSection(key: string, pair: Pair, L: ReturnType<typeof blank>, R: ReturnType<typeof blank>, W: number, H: number) {
  const done = (g: (c: CanvasRenderingContext2D) => void) => {
    paintSection(key, "left", L, W, H, g);
    paintSection(key, "right", R, W, H, g);
    pair.left.needsUpdate = true;
    pair.right.needsUpdate = true;
    pair.rightPlain.needsUpdate = true;
  };
  if (key === "section:work") {
    await fontsFor(['400 80px "Inter Tight"', '400 14px "Inter Tight"']).ready;
    done(drawWorkIndex);
  } else if (key === "section:playground") {
    const [{ PLAYGROUND_PIECES }] = await Promise.all([import("../content.ts"), fontsFor(['700 104px "Caveat"']).ready]);
    done((g) => drawPlayground(g, PLAYGROUND_PIECES));
  } else if (key === "section:about") {
    const fonts = fontsFor([`400 24px "Roboto Slab"`, `500 14px "Roboto Slab"`, `400 12.5px "DM Sans"`, `500 11px "DM Mono"`]);
    await fonts.ready;
    const first = new Map() as Imgs;
    done((g) => drawAbout(g, first));
    const imgs = await loadSectionImages();
    done((g) => drawAbout(g, imgs));
  }
}

/** The two page textures for a case (cached). They start as blank paper and fill in as the data, the image and the fonts arrive. `aspect` is the page's height over its width. */
export function caseHeroTextures(slug: string, aspect: number): Pair {
  const hit = cache.get(slug);
  if (hit) return hit;
  const W = TEX_W;
  const H = Math.round(W * aspect);
  const L = blank(W, H);
  const R = blank(W, H);
  const sectionKey = isSectionKey(slug);
  const RP = sectionKey ? R : blank(W, H);
  const right = texture(R.c);
  const pair = { left: texture(L.c), right, rightPlain: sectionKey ? right : texture(RP.c) };
  cache.set(slug, pair);
  if (sectionKey) {
    void buildSection(slug, pair, L, R, W, H).then(() => ready.add(pair));
    return pair;
  }
  void (async () => {
    const content = await heroContentFor(slug);
    if (!content) return;
    const img = loadImage(content.heroSrc);
    const fonts = Promise.all(['400 34px "Roboto Slab"', '400 16px "DM Sans"', '400 12px "DM Mono"'].map((f) => document.fonts?.load(f).catch(() => [])));
    drawLeft(L.g, W, H, content, null);
    pair.left.needsUpdate = true;
    await fonts;
    drawRight(R.g, W, H, content);
    drawRight(RP.g, W, H, content, false);
    pair.right.needsUpdate = true;
    pair.rightPlain.needsUpdate = true;
    const loaded = await img;
    drawLeft(L.g, W, H, content, loaded);
    pair.left.needsUpdate = true;
    ready.add(pair);
  })();
  return pair;
}

/** The 3D pages' height over width (the book's page plane), which every texture is drawn for. */
export const PAGE_ASPECT = 1.136 / (0.92 - 0.014 / 2);

/** Draws every available case's pages, and the three sections', ahead of time (called once the Work index is up or the book is open), a few at a time so no frame stalls. */
export function preloadCaseHeroes(aspect: number) {
  const keys = [...WORK_ROWS.filter((r) => r.available).map((r) => r.slug), ...SECTION_KEYS];
  keys.forEach((k, i) => window.setTimeout(() => caseHeroTextures(k, aspect), i * 40));
}

/** One finished page texture, if there is one (to warm shaders with). */
export function anyReadyTexture(): THREE.Texture | null {
  for (const pair of ready) return pair.left;
  return null;
}

/** Sends one finished page pair to the graphics card per call (so the first turn does not stall on building mipmaps). Call each frame once the book is open. */
export function warmCaseHeroes(gl: { initTexture?: (t: THREE.Texture) => void }) {
  for (const pair of ready) {
    if (uploaded.has(pair)) continue;
    uploaded.add(pair);
    gl.initTexture?.(pair.left);
    gl.initTexture?.(pair.right);
    gl.initTexture?.(pair.rightPlain);
    return;
  }
}
