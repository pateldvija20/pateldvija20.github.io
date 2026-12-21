import { WORK_ROWS, type WorkRow } from "../workIndex.ts";
import { drawTitleText } from "../type/titleCanvas.ts";
import { rightInk, rightPage } from "../paper.ts";
import { CONTENT, FW, PRIMARY_LABEL, SECONDARY_LABEL, hasSpread, type SpreadSlug } from "./spread/spreadContent.ts";
import { WHITE, DARK_GREY } from "../shades.ts";

/**
 * The Work index's right page drawn on a canvas, for the page-turn leaves and the case hero's book (closed, or with one row open).
 *
 * It mirrors workSpread.css; every number below is that file's, in the CSS's own `--u` (the Figma's frame px, a page is 1238.5 wide).
 * Change a size there and change it here: each comment below names the rule it came from. `paintWorkIndex` draws in those units, so
 * the caller scales the canvas (k desk px per u) and this file never repeats a desk-px magic number.
 */
export const WX = {
  paper: WHITE[10],
  ink: DARK_GREY[40],
  /** .wx-head / .wx-row border-block */
  rule: 2,
  /** .wx-head padding (block, inline), font-size */
  head: { padY: 32, padX: 40, size: 84 },
  row: {
    /** .wx-row flex-basis */
    basis: 137.8,
    /** .wx-row padding-top */
    padTop: 17.8,
    padX: 40,
    /** each row's foot runs under the next (margin-bottom) */
    tuck: 48,
    /** .wx-top top: the title sinks past the next row's stroke */
    drop: 14.2,
    /** .wx-title font-size (one line of it is also what a wrapped title adds, --wrap) */
    title: 72,
    /** .wx-row[data-open] .wx-top padding-right */
    stickerRoom: 282,
  },
  /** .wx-top column-gap */
  gap: 14,
  /** .wx-pill: DM Mono 500 18 / 1.2 / +0.04em; top is .wx-tagslot margin-top (its top on the capitals' top) */
  pill: { top: 8.77, padX: 18, padY: 4.75, size: 18, lh: 1.2, track: 0.04 },
  /** .wx-foot height */
  foot: 75.5,
  /** .wx-body: left/right 40, bottom 32; .wx-side width and gap; .wx-desc 24 / 1.4; .wx-btn 32 / 1.5, padding 16 32; .wx-btns gap */
  body: { padX: 40, bottom: 32, side: 811.3, sideGap: 48, desc: 24, descLh: 1.4, btn: 32, btnLh: 1.5, btnPadY: 16, btnPadX: 32, btnGap: 46, date: 24, dateLh: 1.2, dateTrack: 0.04 },
  /** .wx-emoji: right 84, font-size 175, the icon 1.05em tall, open: translateY(-14%) and the row's tilt */
  icon: { right: 84, em: 175, h: 1.05, lift: -0.14 },
  /** A closed row's sticker peek (.wx-row --peek, from the title's line), and that row's .wx-top margin-right (it reaches 26 past the padding) */
  peek: 18,
  closedReach: 26,
} as const;

const SANS = `"DM Sans", ui-sans-serif, system-ui, sans-serif`;
const MONO = `"DM Mono", ui-monospace, monospace`;

/** The distance between one closed row's top and the next (.wx-row flex-basis minus its negative margin). */
export const WX_STEP = WX.row.basis - WX.row.tuck;
/** INDEX's band: 2 + 32 + 84 + 32 + 2. */
export const WX_HEAD_H = 2 * WX.rule + 2 * WX.head.padY + WX.head.size;

/** The fonts the page needs, for `document.fonts.load`. */
export const WX_FONTS = [`600 ${WX.head.size}px "DM Sans"`, `italic 600 ${WX.head.size}px "Aleo"`, `600 ${WX.row.title}px "DM Sans"`, `italic 600 ${WX.row.title}px "Aleo"`, `500 ${WX.pill.size}px "DM Mono"`, `500 ${WX.body.desc}px "DM Sans"`, `600 ${WX.body.btn}px "DM Sans"`];

/** The sticker image of each row that has one, by slug, as loaded (the open row draws its own). */
export type WorkIndexImages = { icon?: HTMLImageElement | null };

/** Every row's sticker, for the closed rows' peeks (loadRowIcons fills it). */
const rowIcons = new Map<string, HTMLImageElement>();
let iconsLoading: Promise<void> | null = null;
/** Loads every row's sticker once, so the printed index carries the same peeks as the HTML. */
export function loadRowIcons(): Promise<void> {
  iconsLoading ??= Promise.all(
    WORK_ROWS.map(
      (r) =>
        new Promise<void>((done) => {
          if (!r.icon) return done();
          const im = new Image();
          im.onload = () => {
            rowIcons.set(r.slug, im);
            done();
          };
          im.onerror = () => done();
          im.src = r.icon;
        }),
    ),
  ).then(() => undefined);
  return iconsLoading;
}

/** Baseline of a line box `lh` tall from its top, for the current font, as CSS centres the glyphs in it. */
function baseIn(g: CanvasRenderingContext2D, lh: number) {
  const m = g.measureText("Hg");
  return (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
}

function wrapWords(measure: (s: string) => number, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (line && measure(t) > maxW) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/**
 * The page in frame px (x 0..1238.5, y 0..pageH), the CSS's --u = 1. `open` is the slug of the row that is open (null: all closed, the
 * rows resting at the page's foot as at rest). The caller sets the transform; nothing outside the page is touched.
 */
export function paintWorkIndex(g: CanvasRenderingContext2D, pageH: number, open: string | null, imgs: WorkIndexImages = {}) {
  const { rule, row: R, pill: P, body: B } = WX;
  const saved = { ls: (g as unknown as { letterSpacing: string }).letterSpacing };
  const setLs = (px: number) => ((g as unknown as { letterSpacing: string }).letterSpacing = `${px}px`);
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  setLs(0);
  // The paper follows the desk's theme, as workSpread.css (paper.ts RIGHT_PAGE).
  const paper = rightPage();
  const ink = rightInk(WX.ink);
  g.fillStyle = paper;
  g.fillRect(0, 0, FW, pageH);

  const titleW = (text: string, px: number) => drawTitleText(g, text, 0, 0, px, 600, 0, true);
  const pillW = (tag: string) => {
    g.font = `500 ${P.size}px ${MONO}`;
    setLs(P.track * P.size);
    const w = g.measureText(tag.toUpperCase()).width + 2 * P.padX + 2 * rule;
    setLs(0);
    return w;
  };
  const pillH = P.lh * P.size + 2 * P.padY + 2 * rule;

  /** A ruled band: its fill, a rule above and below. */
  const band = (y: number, h: number, bg: string) => {
    g.fillStyle = bg;
    g.fillRect(0, y, FW, h);
    g.fillStyle = ink;
    g.fillRect(0, y, FW, rule);
    g.fillRect(0, y + h - rule, FW, rule);
  };

  // INDEX: DM Sans 600 84, UPPER, the rules above and below it.
  band(0, WX_HEAD_H, paper);
  g.fillStyle = ink;
  g.font = `600 ${WX.head.size}px ${SANS}`;
  drawTitleText(g, "INDEX", WX.head.padX, rule + WX.head.padY + baseIn(g, WX.head.size), WX.head.size, 600, 0);

  const rows = WORK_ROWS;
  const openRow = open ? rows.find((r) => r.slug === open) : undefined;
  const closed = rows.length - (openRow ? 1 : 0);
  const footY = pageH - WX.foot;

  // Whether the open row's title breaks onto a second line beside its tag (the sticker's room is kept, workSpread.css .wx-top).
  const room = FW - 2 * R.padX - R.stickerRoom;
  const openTitleLines = (r: WorkRow) => {
    const pw = pillW(r.tag);
    const text = r.title.toUpperCase();
    g.font = `600 ${R.title}px ${SANS}`;
    if (titleW(text, R.title) + WX.gap + pw <= room + 0.5) return [text];
    return wrapWords((s) => titleW(s, R.title), text, room - WX.gap - pw);
  };
  const lines = openRow ? openTitleLines(openRow) : [];
  const openBasis = R.basis + (lines.length > 1 ? R.title * (lines.length - 1) : 0);
  // The open row takes whatever room the rows and the foot leave (the gap gives it up); with nothing open the gap takes it and the rows sit at the foot.
  const free = Math.max(0, pageH - WX_HEAD_H - WX.foot - closed * WX_STEP - (openRow ? openBasis : 0));
  let y = WX_HEAD_H + (openRow ? 0 : free);

  const drawRow = (r: WorkRow, top: number, h: number, isOpen: boolean) => {
    const bg = isOpen ? r.band : paper;
    const fg = isOpen ? r.ink : ink;
    band(top, h, bg);
    const ty = top + rule + R.padTop + R.drop; // the title's and the tag's top (.wx-top is shifted down by `drop`)
    if (!isOpen) paintPeek(top, ty, h, r);
    g.fillStyle = fg;
    g.font = `600 ${R.title}px ${SANS}`;
    const base = baseIn(g, R.title);
    const text = r.title.toUpperCase();
    const ls = isOpen ? lines : [text];
    let tw = 0;
    ls.forEach((l, i) => {
      tw = Math.max(tw, drawTitleText(g, l, R.padX, ty + i * R.title + base, R.title, 600, 0));
    });
    // The tag, an outlined pill of the row's ink, beside the title's first line.
    const label = r.tag.toUpperCase();
    g.font = `500 ${P.size}px ${MONO}`;
    setLs(P.track * P.size);
    const w = g.measureText(label).width + 2 * P.padX + 2 * rule;
    const px = R.padX + tw + WX.gap;
    g.strokeStyle = fg;
    g.lineWidth = rule;
    g.beginPath();
    g.roundRect(px + rule / 2, ty + P.top + rule / 2, w - rule, pillH - rule, pillH / 2);
    g.stroke();
    g.fillText(label, px + rule + P.padX, ty + P.top + rule + P.padY + baseIn(g, P.lh * P.size));
    setLs(0);
    if (isOpen) {
      paintSticker(top, ty, h, r);
      paintBody(r, top + h - rule - B.bottom);
    }
  };

  /** The sticker, risen beside the tag at the row's right end, turned to the row's own tilt (it waits below the row until then). */
  const paintSticker = (top: number, ty: number, h: number, r: WorkRow) => {
    const im = imgs.icon;
    if (!im || !(im.naturalWidth > 0)) return;
    const ih = WX.icon.em * WX.icon.h;
    const iw = ih * (im.naturalWidth / im.naturalHeight);
    const right = FW - R.padX - WX.icon.right;
    const cx = right - iw / 2;
    const cy = ty + WX.icon.lift * ih + ih / 2;
    g.save();
    g.beginPath();
    g.rect(0, top, FW, h);
    g.clip();
    g.translate(cx, cy);
    g.rotate((r.tilt * Math.PI) / 180);
    g.drawImage(im, -iw / 2, -ih / 2, iw, ih);
    g.restore();
  };

  /** A closed row's sticker: only its top, just above where the next row covers this one, at its own tilt (under the title and tag). */
  const paintPeek = (top: number, ty: number, h: number, r: WorkRow) => {
    const im = rowIcons.get(r.slug);
    if (!im || !(im.naturalWidth > 0)) return;
    const ih = WX.icon.em * WX.icon.h;
    const iw = ih * (im.naturalWidth / im.naturalHeight);
    const right = FW - R.padX + WX.closedReach - WX.icon.right;
    g.save();
    g.beginPath();
    g.rect(0, top, FW, h);
    g.clip();
    g.translate(right - iw / 2, ty + WX.peek + ih / 2);
    g.rotate((r.tilt * Math.PI) / 180);
    g.drawImage(im, -iw / 2, -ih / 2, iw, ih);
    g.restore();
  };

  /** The date on the left, the description and buttons on the right, hanging to the row's foot. */
  const paintBody = (r: WorkRow, bottom: number) => {
    const LH = B.desc * B.descLh;
    const DLH = B.date * B.dateLh;
    g.font = `500 ${B.desc}px ${SANS}`;
    const desc = wrapWords((s) => g.measureText(s).width, r.description, B.side);
    const btnH = 2 * B.btnPadY + B.btn * B.btnLh;
    const sideH = desc.length * LH + B.sideGap + btnH;
    const top = bottom - Math.max(sideH, r.date.length * DLH);
    const sx = FW - B.padX - B.side;
    g.fillStyle = r.ink;
    const db = baseIn(g, LH);
    desc.forEach((l, i) => g.fillText(l, sx, top + i * LH + db));
    g.font = `500 ${B.date}px ${MONO}`;
    setLs(B.dateTrack * B.date);
    g.fillStyle = r.dateInk;
    const mb = baseIn(g, DLH);
    r.date.forEach((l, i) => g.fillText(l.toUpperCase(), B.padX, top + i * DLH + mb));
    setLs(0);
    g.font = `600 ${B.btn}px ${SANS}`;
    const by = top + desc.length * LH + B.sideGap;
    const bb = baseIn(g, B.btn * B.btnLh);
    const tw = g.measureText(PRIMARY_LABEL).width;
    g.fillStyle = r.btn.bg;
    g.fillRect(sx, by, tw + 2 * B.btnPadX, btnH);
    g.fillStyle = r.btn.ink;
    g.fillText(PRIMARY_LABEL, sx + B.btnPadX, by + B.btnPadY + bb);
    if (hasSpread(r.slug) && CONTENT[r.slug as SpreadSlug]?.prototype) {
      g.fillStyle = r.protoInk;
      g.fillText(SECONDARY_LABEL, sx + tw + 2 * B.btnPadX + B.btnGap, by + B.btnPadY + bb);
    }
  };

  // Top to bottom, each row painted over the foot of the one above; the foot strip, painted last, covers the last row's foot.
  for (const r of rows) {
    const isOpen = r === openRow;
    const h = isOpen ? openBasis + free : R.basis;
    drawRow(r, y, h, isOpen);
    y += isOpen ? h : WX_STEP;
  }
  band(footY, WX.foot, paper);
  setLs(parseFloat(saved.ls) || 0);
}

/**
 * The index's left page at rest: Figma's "Case studies" frame (286:47464, 1239 x 1602) without its title, which is drawn live
 * (spreadTitle.ts). WorkSpread's rest page and the page-turn canvas (caseHeroArt drawWorkIndex) both show it.
 */
export const WORK_LEFT_SRC = "/assets/work/spread/left.jpg";
export const WORK_LEFT_BG = "#0073ff";
export const WORK_LEFT_FIG = { w: 1238.5, h: 1601.16 } as const;
