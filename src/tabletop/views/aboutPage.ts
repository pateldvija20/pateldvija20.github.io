import { RIGHT_PAGE, rightInk, rightPage } from "../paper.ts"
import { ABOUT_INLINE, ABOUT_PARAGRAPH, type AboutLink } from "./aboutCopy.ts"

/**
 * The About spread (Dvija, 16 Dec, Figma 287:47732 and 287:47734), set once and drawn twice: the live page (AboutSpread.tsx) and the
 * 3D pages and the turning leaf (scene/caseHeroArt.ts), so a page turn and the open book match.
 *
 * Left page: Figma's own render of the "about thumbnail" frame (the orange refraction pattern, then the polaroid), as the Writing book does.
 * Right page: the paragraph on the page white, DM Sans Medium 28 px at 1.4 (Dvija: 24 a little small), in a 639 px column 300 px in from each side, set
 * ragged and centred top to bottom. Line breaks are worked out here, so the HTML and the canvas break the same way.
 * Everything is in Figma frame px (ABOUT_FIG), each page's frame scaled to cover its page and centred.
 */

export const ABOUT_FIG = { w: 1239, h: 1601 }
export const ABOUT_PAGE_SRC = "/assets/about/page-art.jpg"
/** The polaroid (Figma 160:29701) rendered on its own, laid over the page art where the frame has it, so it and the photo carry
 *  no grain (Dvija, 16 Dec: the frame's noise is for the page only; the page is the orange refraction pattern, Figma 293:48187). */
export const ABOUT_POLAROID = { src: "/assets/about/polaroid.png", x: 351.2, y: 467.15, w: 535.067, h: 667.709 }
export const ABOUT_LEFT_BG = "#f6622d"
export const ABOUT_PAGE = RIGHT_PAGE.light // the light desk; #242525 on the dark one (paper.ts RIGHT_PAGE)
export const ABOUT_INK = "#313232"
export const ABOUT_FONT = '500 28px "DM Sans"'
export const ABOUT_TEXT = { x: 300, w: 639, lh: 39.2 }

export type AbPiece = { kind: "text"; text: string; link: AboutLink | false } | { kind: "emoji"; ch: string }
export type AbLine = { pieces: AbPiece[] }
export type AbText = { top: number; lines: AbLine[] }

/** The paragraph as words (split at spaces), each a few pieces: text, a link's text, or an emoji glued to its punctuation. */
function words(): AbPiece[][] {
  const out: AbPiece[][] = []
  let link: AboutLink | false = false
  for (const chunk of ABOUT_PARAGRAPH.split(/\s+/).filter(Boolean)) {
    const w: AbPiece[] = []
    for (const part of chunk.split(/(\{\w+\}|\[\[x:|\[\[|\]\])/).filter(Boolean)) {
      if (part === "[[x:") link = "x"
      else if (part === "[[") link = "chat"
      else if (part === "]]") link = false
      else {
        const m = /^\{(\w+)\}$/.exec(part)
        const item = m ? ABOUT_INLINE[m[1]] : undefined
        if (item) w.push({ kind: "emoji", ch: item.ch })
        else w.push({ kind: "text", text: part, link })
      }
    }
    if (w.length) out.push(w)
  }
  return out
}

const pieceText = (p: AbPiece) => (p.kind === "text" ? p.text : p.ch)

/** The whole paragraph as one line of pieces, for the phone's column (the browser wraps it). */
export const aboutPieces = (): AbPiece[] => join(words()).pieces

/** Greedy line breaking at spaces, as a browser sets ragged text. Needs DM Sans 500 loaded to be exact. */
export function layoutAboutText(g: CanvasRenderingContext2D): AbText {
  g.font = ABOUT_FONT
  const space = g.measureText(" ").width
  const width = (w: AbPiece[]) => g.measureText(w.map(pieceText).join("")).width
  const lines: AbLine[] = []
  let cur: AbPiece[][] = []
  let cw = 0
  for (const w of words()) {
    const ww = width(w)
    const next = cur.length ? cw + space + ww : ww
    if (cur.length && next > ABOUT_TEXT.w) {
      lines.push(join(cur))
      cur = [w]
      cw = ww
    } else {
      cur.push(w)
      cw = next
    }
  }
  if (cur.length) lines.push(join(cur))
  return { top: (ABOUT_FIG.h - lines.length * ABOUT_TEXT.lh) / 2, lines }
}

/** A line's words as pieces, with the spaces between them put back (inside a link when both sides are the same link). */
function join(ws: AbPiece[][]): AbLine {
  const pieces: AbPiece[] = []
  ws.forEach((w, i) => {
    if (i) {
      const a = ws[i - 1][ws[i - 1].length - 1]
      const b = w[0]
      const link = a.kind === "text" && b.kind === "text" && a.link && a.link === b.link ? a.link : false
      pieces.push({ kind: "text", text: " ", link })
    }
    pieces.push(...w)
  })
  // Neighbouring pieces of the same kind and link run together, so a link is one element.
  const merged: AbPiece[] = []
  for (const p of pieces) {
    const last = merged[merged.length - 1]
    if (last && last.kind === "text" && p.kind === "text" && last.link === p.link) last.text += p.text
    else merged.push({ ...p })
  }
  return { pieces: merged }
}

/** Puts the Figma frame over a W x H canvas as the HTML page does: scaled to cover, centred. */
function frame(g: CanvasRenderingContext2D, W: number, H: number) {
  const k = Math.max(W / ABOUT_FIG.w, H / ABOUT_FIG.h)
  g.setTransform(k, 0, 0, k, (W - ABOUT_FIG.w * k) / 2, (H - ABOUT_FIG.h * k) / 2)
}

/** The left page: the orange ground, Figma's render over it (cover, centred), then the clean polaroid. */
export function paintAboutLeft(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  art: HTMLImageElement | null,
  polaroid: HTMLImageElement | null = null,
) {
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = ABOUT_LEFT_BG
  g.fillRect(0, 0, W, H)
  frame(g, W, H)
  if (art) g.drawImage(art, 0, 0, ABOUT_FIG.w, ABOUT_FIG.h)
  const P = ABOUT_POLAROID
  if (polaroid) g.drawImage(polaroid, P.x, P.y, P.w, P.h)
  g.restore()
}

/** The right page: the page white and the paragraph, links underlined as the HTML underlines them. */
export function paintAboutRight(g: CanvasRenderingContext2D, W: number, H: number) {
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = rightPage()
  g.fillRect(0, 0, W, H)
  frame(g, W, H)
  const t = layoutAboutText(g)
  g.font = ABOUT_FONT
  g.textAlign = "left"
  g.textBaseline = "alphabetic"
  const m = g.measureText("Hg")
  const asc = m.fontBoundingBoxAscent
  const desc = m.fontBoundingBoxDescent
  g.fillStyle = rightInk(ABOUT_INK)
  t.lines.forEach((line, i) => {
    const base = t.top + i * ABOUT_TEXT.lh + (ABOUT_TEXT.lh - (asc + desc)) / 2 + asc
    let x = ABOUT_TEXT.x
    for (const p of line.pieces) {
      const s = pieceText(p)
      const w = g.measureText(s).width
      g.fillText(s, x, base)
      if (p.kind === "text" && p.link) g.fillRect(x, base + 3, w, 1.5)
      x += w
    }
  })
  g.restore()
}
