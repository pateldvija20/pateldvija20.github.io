import { EDITORIAL, PAGE_W } from "./editorialContent.ts";
import { flowText, placeRow, type Flow, type Line, type Measure, type Rect } from "./editorialFlow.ts";

/**
 * The editorial spread's content set onto its pages, from the picture's position: the left page's long body column, and the right
 * page's blocks (the meta row, the title, the description, the button), all flowing around the picture. Pure: the spread (HTML)
 * and the page-turn texture (canvas) both draw what this returns.
 */

export type Metrics = {
  measure: Measure;
  /** Distance between baselines, in layout px. */
  lineH: number;
};

export type BlockSpec = {
  meta: { top: number; items: { text: string; x: number }[] };
  title: { top: number; text: string };
  description: { top: number; text: string };
  cta: { top: number; text: string } | null;
};

export type BlockLayout = {
  meta: Line[];
  title: Line[];
  description: Line[];
  cta: Line | null;
  /** Bottom of the last block. */
  bottom: number;
};

export type SpreadLayout = { left: Line[]; right: BlockLayout };

/** The left page's text keeps this far from the page's edges, so a justified line never touches the paper's edge. */
export const BODY_PAD = 8;
const EDGE = 12;

export function flowFor(m: Metrics, obstacles: Rect[], gap: number = EDITORIAL.gap, minChars: number = EDITORIAL.minSpanChars): Flow {
  return { measure: m.measure, lineH: m.lineH, gap, minSpan: minChars * m.measure("m"), obstacles, maxStretch: 3.2 * m.measure("m") };
}

/** The picture's size and where it starts (the spread's coordinates: the right page begins at PAGE_W). */
export const defaultImageRect = (): Rect => ({ x: EDITORIAL.image.x, y: EDITORIAL.image.y, w: EDITORIAL.image.w, h: EDITORIAL.image.h });

/** Keeps a picture inside `bounds`, `inset` px in from every edge (the default: none). */
export function clampImage(r: Rect, bounds: { w: number; h: number }, inset = 0): Rect {
  const x1 = Math.max(inset, bounds.w - r.w - inset);
  const y1 = Math.max(inset, bounds.h - r.h - inset);
  return { ...r, x: Math.min(Math.max(r.x, inset), x1), y: Math.min(Math.max(r.y, inset), y1) };
}

/** How far the picture keeps from the spine and the left page's edges, in the spread's coordinates. */
export const IMAGE_INSET = PAGE_W * EDITORIAL.inset;

/** The wide spread's picture lives on the left page only: inside it, inset from the spine and the edges. */
export const clampToLeftPage = (r: Rect, pageH: number): Rect => clampImage(r, { w: PAGE_W, h: pageH }, IMAGE_INSET);

/** The body column of a page: `y0` the top of its first line, set down to `pageH`. */
export function layoutBody(text: string, x0: number, x1: number, y0: number, pageH: number, f: Flow): Line[] {
  return flowText(text, x0, x1, y0, pageH, true, f).lines;
}

/**
 * The blocks in order, each below the one before (a block never starts above the previous block's bottom plus a line), each as close to its
 * designed top as the picture allows. If they would end below the page they are tried again higher up, so nothing is pushed off it.
 */
export function layoutBlocks(spec: BlockSpec, x0: number, x1: number, pageH: number, f: Flow): BlockLayout {
  const limit = pageH - EDGE;
  const run = (shift: number): BlockLayout => {
    const far = pageH * 3;
    const top = (t: number, floor: number) => Math.max(t - shift, floor);
    const m = placeRow(spec.meta.items, x0, x1, top(spec.meta.top, EDGE), far, f);
    let y = m.bottom;
    const title = flowText(spec.title.text, x0, x1, top(spec.title.top, y + f.lineH), far, true, f);
    y = Math.max(y, title.bottom);
    const desc = flowText(spec.description.text, x0, x1, top(spec.description.top, y + f.lineH), far, false, f);
    y = Math.max(y, desc.bottom);
    let cta: Line | null = null;
    if (spec.cta) {
      const c = placeRow([{ text: spec.cta.text, x: 0 }], x0, x1, top(spec.cta.top, y + f.lineH), far, f);
      cta = c.lines[0] ?? null;
      y = Math.max(y, c.bottom);
    }
    return { meta: m.lines, title: title.lines, description: desc.lines, cta, bottom: y };
  };
  let best = run(0);
  const maxShift = Math.max(0, spec.meta.top - EDGE);
  for (let shift = f.lineH / 2; best.bottom > limit && shift <= maxShift; shift += f.lineH / 2) {
    const r = run(shift);
    if (r.bottom < best.bottom) best = r;
  }
  return best;
}

export function wideSpec(): BlockSpec {
  const r = EDITORIAL.right;
  return {
    meta: { top: r.meta.top, items: r.meta.items.map((i) => ({ text: i.text, x: i.x })) },
    title: { top: r.title.top, text: r.title.text },
    description: { top: r.description.top, text: r.description.text },
    cta: { top: r.cta.top, text: r.cta.text },
  };
}

/** The whole spread: `img` on the left page (it never crosses the spine, so the right page is not set around it). `pageH` is the page's visible height. */
export function layoutSpread(img: Rect, m: Metrics, pageH: number): SpreadLayout {
  const left = layoutBody(EDITORIAL.body.paragraphs.join(" "), BODY_PAD, PAGE_W - BODY_PAD, EDITORIAL.body.top, pageH, flowFor(m, [img]));
  const rf = flowFor(m, []);
  const right = layoutBlocks(wideSpec(), EDITORIAL.right.x, EDITORIAL.right.x + EDITORIAL.right.w, pageH, rf);
  return { left, right };
}

/** The phone's single page `w` x `h`: the blocks first, the body text under them, both around the picture. */
export function layoutSingle(img: Rect, m: Metrics, w: number, h: number): { blocks: BlockLayout; body: Line[] } {
  const pad = Math.round(m.lineH * 0.8);
  const colW = w - 2 * pad;
  const r = EDITORIAL.right;
  const spec: BlockSpec = {
    meta: { top: pad, items: r.meta.items.map((i) => ({ text: i.text, x: (i.x / r.w) * colW })) },
    title: { top: pad, text: r.title.text },
    description: { top: pad, text: r.description.text },
    cta: { top: pad, text: r.cta.text },
  };
  // A phone's page is narrow already: a run beside the picture needs more room than on the wide spread to read as a line.
  const f = flowFor(m, [img], Math.round(m.lineH * 0.7), EDITORIAL.narrow.minSpanChars);
  const blocks = layoutBlocks(spec, pad, w - pad, h * 3, f);
  const body = layoutBody(EDITORIAL.body.paragraphs.join(" "), pad, w - pad, blocks.bottom + m.lineH, h, f);
  return { blocks, body };
}
