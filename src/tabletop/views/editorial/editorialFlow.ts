/**
 * The editorial spread's line layout: pure functions, no DOM and no React. Text is set the way a magazine sets it around a picture:
 * for every line band the picture's rectangle (grown by a gap) is taken away from the text column, and the spans that are left are
 * filled word by word, left to right then top to bottom, so the order of the words never changes. A span too narrow to be worth
 * setting is left empty; a band with no usable span at all is skipped, and the text carries on below the picture.
 * `measure` gives a string's width in px (the spread measures the font actually in use), so the layout works with any face.
 */

export type Rect = { x: number; y: number; w: number; h: number };
export type Span = { x0: number; x1: number };
export type Measure = (text: string) => number;

/** One run of text on one line: `x` is its left edge, `w` the width it fills, `wordSpacing` the extra px added after each space (justification). */
export type Line = { text: string; x: number; y: number; w: number; wordSpacing: number };

export type Flow = {
  measure: Measure;
  lineH: number;
  /** The space kept between a picture and any text. */
  gap: number;
  /** The narrowest span worth setting text in (px). */
  minSpan: number;
  /** The pictures the text goes around, in the same coordinates as the column. */
  obstacles: readonly Rect[];
  /** A justified run whose spaces would stretch by more than this (px each) is left ragged instead. Default: no limit. */
  maxStretch?: number;
};

/** The picture's rectangle grown by the gap: the area text keeps out of. */
export const grown = (r: Rect, gap: number): Rect => ({ x: r.x - gap, y: r.y - gap, w: r.w + 2 * gap, h: r.h + 2 * gap });

/** The spans of the column `x0..x1` that are free for the line band `y..y+lineH`, left to right, narrower than `minSpan` dropped. */
export function freeSpans(x0: number, x1: number, y: number, f: Pick<Flow, "lineH" | "gap" | "minSpan" | "obstacles">): Span[] {
  let spans: Span[] = [{ x0, x1 }];
  const cuts: Span[] = [];
  for (const o of f.obstacles) {
    const g = grown(o, f.gap);
    if (y < g.y + g.h && y + f.lineH > g.y) cuts.push({ x0: g.x, x1: g.x + g.w });
  }
  cuts.sort((a, b) => a.x0 - b.x0);
  for (const c of cuts) {
    const next: Span[] = [];
    for (const s of spans) {
      if (c.x1 <= s.x0 || c.x0 >= s.x1) next.push(s);
      else {
        if (c.x0 > s.x0) next.push({ x0: s.x0, x1: c.x0 });
        if (c.x1 < s.x1) next.push({ x0: c.x1, x1: s.x1 });
      }
    }
    spans = next;
  }
  return spans.filter((s) => s.x1 - s.x0 >= f.minSpan);
}

const VOWEL = /[aeiouy]/i;
const LETTER = /[a-z]/i;
/** Letter pairs that stay together: digraphs ("th") and the clusters a syllable often starts with ("tr", "pl"). */
const DIGRAPHS = new Set(["th", "ch", "sh", "ph", "wh", "ck", "gh", "qu", "ng", "tr", "br", "cr", "dr", "fr", "gr", "pr", "bl", "cl", "fl", "gl", "pl", "sl", "sc", "sp", "st"]);

/**
 * Where to hyphenate `word`, at most `max` letters in, at least 2 in and 3 from the end: a rough syllable break, so a word
 * splits as "respon-sibilities" or "manage-ment" rather than mid-syllable. Prefers a break between two consonants (not a
 * pair that stays together, like "th" or "tr"), then one after a vowel before a consonant; falls back to `max` when the word offers neither.
 */
export function breakAt(word: string, max: number): number {
  const ok = (n: number) => n >= 2 && word.length - n >= 3 && LETTER.test(word[n - 1]) && LETTER.test(word[n]);
  const cons = (c: string) => LETTER.test(c) && !VOWEL.test(c);
  for (let n = max; n >= 2; n--) {
    if (ok(n) && cons(word[n - 1]) && cons(word[n]) && !DIGRAPHS.has((word[n - 1] + word[n]).toLowerCase()) && VOWEL.test(word.slice(0, n)) && VOWEL.test(word.slice(n))) return n;
  }
  for (let n = max; n >= 2; n--) {
    if (ok(n) && VOWEL.test(word[n - 1]) && cons(word[n]) && VOWEL.test(word.slice(n))) return n;
  }
  return max;
}

/** Where to go when no span is usable at `y`: the lowest bottom edge of the grown pictures in the way (so text starts one gap under them), else the next line. */
function nextBand(y: number, f: Flow): number {
  let to = Infinity;
  for (const o of f.obstacles) {
    const g = grown(o, f.gap);
    if (y < g.y + g.h && y + f.lineH > g.y) to = Math.min(to, g.y + g.h);
  }
  return to === Infinity || to <= y ? y + f.lineH : to;
}

export type FlowResult = {
  lines: Line[];
  /** The bottom of the last line set (or `y0` when nothing was set). */
  bottom: number;
  /** How many words were set (all of them unless `maxY` stopped the text). */
  used: number;
};

/**
 * Sets `text` in the column `x0..x1` from `y0` down. Every run but the paragraph's last is justified to its span when `justify` is on.
 * `maxY` stops the text at the first line that would start at or below it (the long left-page column ends at the page's foot).
 */
export function flowText(text: string, x0: number, x1: number, y0: number, maxY: number, justify: boolean, f: Flow): FlowResult {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: Line[] = [];
  const colW = x1 - x0;
  const spaceW = f.measure(" ");
  let wi = 0;
  let y = y0;
  let bottom = y0;
  let guard = 0;
  while (wi < words.length && y < maxY && guard++ < 5000) {
    const spans = freeSpans(x0, x1, y, f);
    if (!spans.length) {
      y = nextBand(y, f);
      continue;
    }
    const runs: { text: string; span: Span; width: number; spaces: number }[] = [];
    for (const span of spans) {
      const room = span.x1 - span.x0;
      let line = "";
      let width = 0;
      let spaces = 0;
      while (wi < words.length) {
        const next = line ? `${line} ${words[wi]}` : words[wi];
        const w = line ? width + spaceW + f.measure(words[wi]) : f.measure(words[wi]);
        if (w <= room + 0.01) {
          if (line) spaces++;
          line = next;
          width = w;
          wi++;
          continue;
        }
        // Beside the picture the spans are narrow: a long word that will not fit would otherwise hold up every band
        // until the picture ends, leaving the sides empty. Hyphenate it across the span instead (at least 2 letters before the break and 3 after).
        const narrow = room < colW - 0.01;
        if (narrow && words[wi].length >= 6) {
          const word = words[wi];
          const lead = line ? width + spaceW : 0;
          let fit = word.length - 3;
          while (fit >= 2 && lead + f.measure(word.slice(0, fit) + "-") > room + 0.01) fit--;
          const n = fit >= 2 ? breakAt(word, fit) : 0;
          if (n >= 2) {
            line = line ? `${line} ${word.slice(0, n)}-` : `${word.slice(0, n)}-`;
            if (lead) spaces++;
            width = lead + f.measure(word.slice(0, n) + "-");
            words[wi] = word.slice(n);
          }
          break;
        }
        // A word wider than the whole column cannot go anywhere whole: break it to fit this span.
        if (!line && f.measure(words[wi]) > colW) {
          let n = words[wi].length - 1;
          while (n > 1 && f.measure(words[wi].slice(0, n)) > room) n--;
          line = words[wi].slice(0, n);
          width = f.measure(line);
          words[wi] = words[wi].slice(n);
        }
        break;
      }
      // A lone short word in a narrow span beside the picture reads as an orphan: leave the span empty and let the word go on to the next span or band.
      if (line && spaces === 0 && wi > 0 && words[wi - 1] === line && width < f.minSpan && room < colW - 0.01 && wi < words.length) {
        wi--;
        continue;
      }
      if (line) runs.push({ text: line, span, width, spaces });
    }
    if (!runs.length) {
      y += f.lineH;
      continue;
    }
    const last = wi >= words.length;
    runs.forEach((r, i) => {
      const room = r.span.x1 - r.span.x0;
      const stretch = r.spaces > 0 ? (room - r.width) / r.spaces : 0;
      const ragged = !justify || (last && i === runs.length - 1) || r.spaces === 0 || (f.maxStretch !== undefined && stretch > f.maxStretch);
      lines.push({ text: r.text, x: r.span.x0, y, w: ragged ? r.width : room, wordSpacing: ragged ? 0 : stretch });
    });
    bottom = y + f.lineH;
    y += f.lineH;
  }
  return { lines, bottom, used: wi };
}

/**
 * Sets single-line items (the meta row, the button) on one band, each as near its wished x as the free spans allow, in order and not touching.
 * The row is tried at `y0`, then lower until every item has room. Returns the lines and the row's bottom.
 */
export function placeRow(items: { text: string; x: number }[], x0: number, x1: number, y0: number, maxY: number, f: Flow): { lines: Line[]; bottom: number; ok: boolean } {
  const gapMin = f.measure("  ");
  let y = y0;
  for (let guard = 0; guard < 200 && y < maxY; guard++) {
    const spans = freeSpans(x0, x1, y, f);
    const lines: Line[] = [];
    let cursor = x0;
    let fits = spans.length > 0;
    for (const it of items) {
      if (!fits) break;
      const w = f.measure(it.text);
      const want = x0 + it.x;
      let best: { x: number; d: number } | null = null;
      for (const s of spans) {
        const lo = Math.max(s.x0, cursor);
        const hi = s.x1 - w;
        if (lo > hi + 0.01) continue;
        const x = Math.min(Math.max(want, lo), Math.max(lo, hi));
        const d = Math.abs(x - want);
        if (!best || d < best.d) best = { x, d };
      }
      if (!best) fits = false;
      else {
        lines.push({ text: it.text, x: best.x, y, w, wordSpacing: 0 });
        cursor = best.x + w + gapMin;
      }
    }
    if (fits) return { lines, bottom: y + f.lineH, ok: true };
    y = nextBand(y, f);
  }
  return { lines: [], bottom: y0, ok: false };
}
