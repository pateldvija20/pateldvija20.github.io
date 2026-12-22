import { PLAY_CHIPS, PLAY_PROJECTS, playCat, playSide, type PlayChip, type PlayProject } from "../playground/projects.ts"
import { WHITE, LIGHT_GREY, DARK_GREY, BLACK } from "../shades.ts"
import { TITLES, TITLE_FONTS, paintSpreadTitle } from "./spreadTitle.ts"

/**
 * The Playground book, open (Dvija, 16 Dec; Figma 291:47997 for the dark desk, 292:48145 for the light one). Each page is a Figma frame
 * (1239 x 1601) in Figma px, scaled to cover the page, as the About and Writing books.
 *   Left: Figma's render of the page (deep purple, the gradient and its grain, the PLAY GROUND wordmark), still.
 *   Right: one row of chips (All, PLAY_CHIPS, then Tools) across the top, and under them the projects in two
 *   columns, each card its cover at its own shape with the title under it. The grid scrolls under the header. The right page goes
 *   against the desk's theme, as Writing does: the light page on the dark desk, the dark page on the light one. Never pure black or white.
 * The grid's places come from layoutPlayGrid, which the HTML page and the page-turn copy (scene/caseHeroArt.ts) both use, so they match.
 */

export const PLAY_FIG = { w: 1239, h: 1601 }
export const PLAY_LEFT_SRC = "/assets/playground/spread/left.jpg"
export const PLAY_LEFT_BG = "#23006d"

/**
 * The header (Figma 292:48142, reworked by Dvija on 18 Dec): one row, 32 in from the corner. The toggle is a segmented control: both
 * words in one track, a light thumb behind the one shown, the two halves equal (segPadX either side of the longer word, segPad inside
 * the track). The chips, outlined, beside it (the row scrolls sideways when they do not fit). Toggle and chips are both 48 tall, 12
 * apart, 16 between the toggle and the chips; the cards start 40 below.
 */
// Dvija, 19 Dec: the toggle a filled track 64 tall (size + 2 * tPadY), the thumb 8 in (segPad); the chips beside it outlined, 44 tall
// (size + 2 * cPadY), with a 1.5 line; 22 medium throughout.
// Dvija, 21 Dec: the pills as danieltriendl.com's, their words the card titles' size (24) and regular, the pill about 2.25 times as tall
// (54) and 26 either side.
export const PLAY_HEAD = { pad: 32, h: 120, size: 24, font: '400 24px "DM Sans"', tPadY: 20, segPad: 0, segPadX: 26, cPadX: 26, cPadY: 15, cGap: 12, split: 16, line: 1.5 }

/** The grid: cards rounded 24, the title 20 under its card. Its edges line up with the header's (32 in, 32 below the pills), 16 Dec. */
export const PLAY_GRID = {
  x: PLAY_HEAD.pad,
  top: PLAY_HEAD.h,
  gap: 32,
  /** Two columns (Dvija, 16 Dec: back from one), each card into the shorter one. */
  cols: 2,
  colW: (1239 - 2 * PLAY_HEAD.pad - 32) / 2,
  radius: 24,
  // Dvija, 21 Dec: smaller, after danieltriendl.com's grid (title and category one size, the title medium, the category regular,
  // about 1.2 leading): 24 frame px is about 10 on a 1440 screen, in step with his 14 px under cards half the width.
  titleGap: 16,
  titleFont: '500 24px "DM Sans"',
  titleLH: 30,
  rowGap: 56,
  bottom: 96,
}

export type PlayColors = { page: string; track: string; segOn: string; cat: string; on: string; ink: string; chip: string; chipOn: string; chipOnInk: string; title: string; soon: string; soonInk: string; chipLine: string; chipOnLine: string; thumb: string; dim: string }

/** By the page's own look: "light" is Figma's Index_dark right page (shown on the dark desk), "dark" its Index_light one. */
export const PLAY_COLORS: Record<"light" | "dark", PlayColors> = {
  // Keyed by the desk's theme (Dvija, 16 Dec: every right page is #fdfefe on the light desk, #242525 with light text on the dark one). The
  // dark page keeps the Figma dark frame's pills.
  light: { page: WHITE[10], track: BLACK[0], segOn: BLACK[40], cat: LIGHT_GREY[30], on: BLACK[0], ink: BLACK[40], chip: BLACK[0], chipOn: BLACK[40], chipOnInk: WHITE[10], title: BLACK[40], soon: BLACK[0], soonInk: "#7a7486", chipLine: LIGHT_GREY[0], chipOnLine: "#9d6ce8", thumb: WHITE[0], dim: LIGHT_GREY[30] },
  dark: { page: DARK_GREY[20], track: LIGHT_GREY.base, segOn: DARK_GREY[40], cat: LIGHT_GREY[20], on: LIGHT_GREY[30], ink: LIGHT_GREY[0], chip: LIGHT_GREY.base, chipOn: LIGHT_GREY[0], chipOnInk: DARK_GREY[20], title: LIGHT_GREY[0], soon: BLACK[40], soonInk: LIGHT_GREY[20], chipLine: LIGHT_GREY[40], chipOnLine: "#ccaceb", thumb: LIGHT_GREY[0], dim: LIGHT_GREY[20] },
}

/** The right page's colours for the desk's theme (both light pages now, 16 Dec). */
export const playPageLook = (deskDark: boolean): "light" | "dark" => (deskDark ? "dark" : "light")
export const playDeskDark = () => typeof document !== "undefined" && document.documentElement.dataset.deskTheme === "dark"

/** One row of chips, no toggle (Dvija, 19 Dec): All, the types, then Tools. */
export type PlayPick = PlayChip | "Tools"
export type PlayFilter = { chip: PlayPick | null }
// A pill with no cards under it is left out (Dvija, 21 Dec), so the row only offers filters that show something.
export const PLAY_PICKS: PlayPick[] = ([...PLAY_CHIPS, "Tools"] as PlayPick[]).filter((chip) => playFiltered({ chip }).length > 0)

/** The projects a filter shows, in the list's order: All shows everything, Tools the tools, a type the projects under it. */
export function playFiltered(f: PlayFilter): PlayProject[] {
  if (!f.chip) return PLAY_PROJECTS
  if (f.chip === "Tools") return PLAY_PROJECTS.filter((p) => playSide(p) === "Tools")
  const chip = f.chip
  return PLAY_PROJECTS.filter((p) => p.chips.includes(chip))
}

/** A card's shape (width over height): the composed HackSVIT thumbnail, a cover clip's frame, else 4:5 for a "coming soon" card. */
export function playRatio(p: PlayProject): number {
  if (p.thumb === "hacksvit") return 613 / 865
  // The clip cropped to the desk itself: the recording's top strip and edge fringe gone (18 Dec).
  if (p.slug === "footer") return 1512 / 460
  if (p.slug === "job-desk") return 1920 / 1080
  // The card's own clip on banana yellow, framed close round the card (Dvija, 19 Dec); 1.2 keeps it in one column.
  if (p.slug === "metal-card") return 960 / 800
  // The folder's clip, its card cropped square-ish (Dvija, 19 Dec); one column, as the metal card.
  if (p.slug === "folder" || p.slug === "stickers" || p.slug === "stamp") return 900 / 800
  // Coming soon: 4:5, a half-width card (16 Dec).
  return 4 / 5
}

/** A title's lines in the column's width (greedy, at word breaks). */
function wrap(g: CanvasRenderingContext2D, text: string, w: number): string[] {
  g.font = PLAY_GRID.titleFont
  const out: string[] = []
  let line = ""
  for (const word of text.split(" ")) {
    const t = line ? `${line} ${word}` : word
    if (line && g.measureText(t).width > w) {
      out.push(line)
      line = word
    } else line = t
  }
  if (line) out.push(line)
  return out
}

/** The category, smaller and grey, at the far right of the title's first line (Dvija, 19 Dec); the title wraps short of it. */
export const PLAY_CAT = { font: '400 24px "DM Sans"', gap: 16 }

/** A title's lines and where its category goes: `cat.line` (an index into the lines) and `cat.x` along it. */
function titleBlock(g: CanvasRenderingContext2D, p: PlayProject, w: number): { lines: string[]; cat: { line: number; x: number }; n: number } {
  g.font = PLAY_CAT.font
  const catW = g.measureText(playCat(p)).width
  const lines = wrap(g, p.title, w - catW - PLAY_CAT.gap)
  return { lines, cat: { line: 0, x: w - catW }, n: lines.length }
}

export type PlayCell = { p: PlayProject; x: number; y: number; w: number; h: number; lines: string[]; cat: { line: number; x: number }; titleY: number; wide: boolean }

/** A card wider than it is tall (a landscape clip) spans both columns. */
// The footer keeps to one column, at its own strip shape (Dvija, 19 Dec).
export const playWide = (p: PlayProject) => p.slug !== "footer" && playRatio(p) > 1.2

/** The grid: each card goes into the shorter column. y is in frame px from the page's top. `height` is where the last one ends. */
export function layoutPlayGrid(g: CanvasRenderingContext2D, list: PlayProject[]): { cells: PlayCell[]; height: number } {
  const G = PLAY_GRID
  const cols = Array.from({ length: G.cols }, () => G.top)
  const cells: PlayCell[] = []
  const wideW = G.colW * G.cols + G.gap * (G.cols - 1)
  // A wide card (a landscape clip) takes the whole row, both columns (Dvija, 18 Dec). So no column is left with a hole beside it, it waits
  // while the next narrow cards even the columns out, then goes in under them.
  const placeWide = (p: PlayProject) => {
    const y = Math.max(...cols)
    const h = wideW / playRatio(p)
    const { lines, cat, n } = titleBlock(g, p, wideW)
    const titleY = y + h + G.titleGap
    cols.fill(titleY + n * G.titleLH + G.rowGap)
    cells.push({ p, x: G.x, y, w: wideW, h, lines, cat, titleY, wide: true })
  }
  const even = () => Math.max(...cols) - Math.min(...cols) < G.colW * 0.3
  const waiting: PlayProject[] = []
  for (const p of list) {
    if (playWide(p)) {
      if (even() && !waiting.length) placeWide(p)
      else waiting.push(p)
      continue
    }
    const c = cols.indexOf(Math.min(...cols))
    const x = G.x + c * (G.colW + G.gap)
    const y = cols[c]
    const h = G.colW / playRatio(p)
    const { lines, cat, n } = titleBlock(g, p, G.colW)
    const titleY = y + h + G.titleGap
    cols[c] = titleY + n * G.titleLH + G.rowGap
    cells.push({ p, x, y, w: G.colW, h, lines, cat, titleY, wide: false })
    while (waiting.length && even()) placeWide(waiting.shift()!)
  }
  for (const p of waiting) placeWide(p)
  return { cells, height: Math.max(...cols) - G.rowGap + G.bottom }
}

export type PlayPill = { label: string; x: number; y: number; w: number; h: number; on: boolean }

/** The header's pills, from the right page's top left: one row of chips, All first and Tools last (Dvija, 19 Dec: no toggle). */
export function layoutPlayHead(g: CanvasRenderingContext2D, f: PlayFilter): { chips: PlayPill[] } {
  const H = PLAY_HEAD
  g.font = H.font
  const tw = (s: string) => g.measureText(s).width
  // The row keeps the height the toggle gave it, so the grid below starts where it did.
  const th = H.size + 2 * H.tPadY
  const ch = H.size + 2 * H.cPadY
  let cx = H.pad
  const cy = H.pad + (th - ch) / 2
  const chips = ["All", ...PLAY_PICKS].map((label) => {
    const w = tw(label) + 2 * H.cPadX
    const pill = { label, x: cx, y: cy, w, h: ch, on: label === "All" ? !f.chip : f.chip === label }
    cx += w + H.cGap
    return pill
  })
  return { chips }
}

/** Puts the Figma frame over a W x H canvas as the HTML page does: scaled to cover, centred. */
function frame(g: CanvasRenderingContext2D, W: number, H: number, top = false) {
  const k = Math.max(W / PLAY_FIG.w, H / PLAY_FIG.h)
  g.setTransform(k, 0, 0, k, (W - PLAY_FIG.w * k) / 2, top ? 0 : (H - PLAY_FIG.h * k) / 2)
}

/** The left page: the deep purple, then Figma's render over it. */
export function paintPlayLeft(g: CanvasRenderingContext2D, W: number, H: number, art: HTMLImageElement | null) {
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = PLAY_LEFT_BG
  g.fillRect(0, 0, W, H)
  frame(g, W, H)
  if (art) g.drawImage(art, 0, 0, PLAY_FIG.w, PLAY_FIG.h)
  paintSpreadTitle(g, TITLES.playground)
  g.restore()
}

/** The text's baseline for a box of height h at y, the text centred in it (DM Sans' own ascent and descent). */
function midBase(g: CanvasRenderingContext2D, y: number, h: number) {
  const m = g.measureText("Hg")
  return y + (h - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent
}

/**
 * The right page at rest (All, the grid's top): the page colour, the cards, the header over them. `pic` draws a project's picture
 * into a box (the caller's, so the composed thumbnails and loaded images stay in caseHeroArt).
 */
export function paintPlayRight(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  deskDark: boolean,
  pic: (g: CanvasRenderingContext2D, p: PlayProject, x: number, y: number, w: number, h: number, c: PlayColors) => void,
) {
  const C = PLAY_COLORS[playPageLook(deskDark)]
  const f: PlayFilter = { chip: null }
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = C.page
  g.fillRect(0, 0, W, H)
  // Hung from the page's top, as the HTML page.
  frame(g, W, H, true)
  const { cells } = layoutPlayGrid(g, playFiltered(f))
  g.save()
  g.beginPath()
  g.rect(0, PLAY_HEAD.h, PLAY_FIG.w, PLAY_FIG.h - PLAY_HEAD.h)
  g.clip()
  for (const c of cells) {
    if (c.y > PLAY_FIG.h) continue
    g.save()
    g.beginPath()
    g.roundRect(c.x, c.y, c.w, c.h, PLAY_GRID.radius)
    g.clip()
    pic(g, c.p, c.x, c.y, c.w, c.h, C)
    g.restore()
    g.font = PLAY_GRID.titleFont
    g.fillStyle = C.title
    g.textAlign = "left"
    c.lines.forEach((l, i) => g.fillText(l, c.x, midBase(g, c.titleY + i * PLAY_GRID.titleLH, PLAY_GRID.titleLH)))
    g.font = PLAY_CAT.font
    g.fillStyle = C.cat
    g.fillText(playCat(c.p), c.x + c.cat.x, midBase(g, c.titleY + c.cat.line * PLAY_GRID.titleLH, PLAY_GRID.titleLH))
  }
  g.restore()
  const head = layoutPlayHead(g, f)
  g.font = PLAY_HEAD.font
  g.textAlign = "center"
  // The chips, filled: the chosen one in the ink, the rest in the toggle's grey with no outline (Dvija, 19 Dec).
  g.textAlign = "center"
  for (const c of head.chips) {
    g.beginPath()
    g.fillStyle = c.on ? C.chipOn : C.track
    g.roundRect(c.x, c.y, c.w, c.h, c.h / 2)
    g.fill()
    g.fillStyle = c.on ? C.chipOnInk : C.ink
    g.fillText(c.label, c.x + c.w / 2, midBase(g, c.y, c.h))
  }
  g.textAlign = "left"
  g.restore()
}

/** The fonts the right page draws with. */
export const PLAY_FONTS = [PLAY_HEAD.font, PLAY_GRID.titleFont, PLAY_CAT.font, ...TITLE_FONTS]
