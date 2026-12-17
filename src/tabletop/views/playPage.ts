import { PLAY_CHIPS, PLAY_PROJECTS, playSide, type PlayChip, type PlayProject } from "../playground/projects.ts"
import { TITLES, TITLE_FONTS, paintSpreadTitle } from "./spreadTitle.ts"

/**
 * The Playground book, open (Dvija, 16 Dec; Figma 291:47997 for the dark desk, 292:48145 for the light one). Each page is a Figma frame
 * (1239 x 1601) in Figma px, scaled to cover the page, as the About and Writing books.
 *   Left: Figma's render of the page (deep purple, the gradient and its grain, the PLAY GROUND wordmark), still.
 *   Right: a toggle (Exploration / Tools) and chips (All, then PLAY_CHIPS) across the top, and under them the projects in two
 *   columns, each card its cover at its own shape with the title under it. The grid scrolls under the header. The right page goes
 *   against the desk's theme, as Writing does: the light page on the dark desk, the dark page on the light one. Never pure black or white.
 * The grid's places come from layoutPlayGrid, which the HTML page and the page-turn copy (scene/caseHeroArt.ts) both use, so they match.
 */

export const PLAY_FIG = { w: 1239, h: 1601 }
export const PLAY_LEFT_SRC = "/assets/playground/spread/left.jpg"
export const PLAY_LEFT_BG = "#0c0025"

/** The header (Figma 292:48142): 32 padding; the toggle's pills 24 / 20 padding inside a 4 padded track; the chips 24 / 12, 12 apart. */
export const PLAY_HEAD = { pad: 32, h: 136, font: '600 24px "DM Sans"', tTrack: 4, tGap: 10, tPadX: 24, tPadY: 20, cPadX: 24, cPadY: 12, cGap: 12, cWrap: 0 }

/** The grid: cards rounded 24, the title 20 under its card. Its edges line up with the header's (32 in, 32 below the pills), 16 Dec. */
export const PLAY_GRID = {
  x: PLAY_HEAD.pad,
  top: PLAY_HEAD.h,
  gap: 32,
  /** Two columns (Dvija, 16 Dec: back from one), each card into the shorter one. */
  cols: 2,
  colW: (1239 - 2 * PLAY_HEAD.pad - 32) / 2,
  radius: 24,
  titleGap: 20,
  titleFont: '600 32px "DM Sans"',
  titleLH: 42,
  rowGap: 56,
  bottom: 96,
}

export type PlayColors = { page: string; track: string; on: string; ink: string; chip: string; chipOn: string; chipOnInk: string; title: string; soon: string; soonInk: string }

/** By the page's own look: "light" is Figma's Index_dark right page (shown on the dark desk), "dark" its Index_light one. */
export const PLAY_COLORS: Record<"light" | "dark", PlayColors> = {
  // Keyed by the desk's theme (Dvija, 16 Dec: every right page is #fdfeff on the light desk, #232323 with light text on the dark one). The
  // dark page keeps the Figma dark frame's pills.
  light: { page: "#fdfeff", track: "#f3f3f3", on: "#e5e5e5", ink: "#212121", chip: "#e5e5e5", chipOn: "#e2c4f8", chipOnInk: "#212121", title: "#212121", soon: "#f1eef7", soonInk: "#7a7486" },
  dark: { page: "#232323", track: "#383a3d", on: "#878686", ink: "#cbcbcb", chip: "#383a3d", chipOn: "#ccaceb", chipOnInk: "#212121", title: "#cbcbcb", soon: "#2f3135", soonInk: "#8f8b97" },
}

/** The right page's colours for the desk's theme (both light pages now, 16 Dec). */
export const playPageLook = (deskDark: boolean): "light" | "dark" => (deskDark ? "dark" : "light")
export const playDeskDark = () => typeof document !== "undefined" && document.documentElement.dataset.deskTheme === "dark"

export type PlaySide = "Exploration" | "Tools"
export type PlayFilter = { side: PlaySide; chip: PlayChip | null }

/** The projects a filter shows, in the list's order. Tools ignores the chip. */
export function playFiltered(f: PlayFilter): PlayProject[] {
  return PLAY_PROJECTS.filter((p) => playSide(p) === f.side && (f.side === "Tools" || !f.chip || p.chips.includes(f.chip)))
}

/** A card's shape (width over height): the composed HackSVIT thumbnail, a cover clip's frame, else 4:5 for a "coming soon" card. */
export function playRatio(p: PlayProject): number {
  if (p.thumb === "hacksvit") return 613 / 865
  // The clip cropped to the footer band, its white margin gone (16 Dec).
  if (p.slug === "footer") return 1516 / 486
  if (p.slug === "job-desk") return 1920 / 1080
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

export type PlayCell = { p: PlayProject; x: number; y: number; w: number; h: number; lines: string[]; titleY: number }

/** The grid: each card goes into the shorter column. y is in frame px from the page's top. `height` is where the last one ends. */
export function layoutPlayGrid(g: CanvasRenderingContext2D, list: PlayProject[]): { cells: PlayCell[]; height: number } {
  const G = PLAY_GRID
  const cols = Array.from({ length: G.cols }, () => G.top)
  const cells = list.map((p) => {
    const c = cols.indexOf(Math.min(...cols))
    const x = G.x + c * (G.colW + G.gap)
    const y = cols[c]
    const h = G.colW / playRatio(p)
    const lines = wrap(g, p.title, G.colW)
    const titleY = y + h + G.titleGap
    cols[c] = titleY + lines.length * G.titleLH + G.rowGap
    return { p, x, y, w: G.colW, h, lines, titleY }
  })
  return { cells, height: Math.max(...cols) - G.rowGap + G.bottom }
}

export type PlayPill = { label: string; x: number; y: number; w: number; h: number; on: boolean }

/** The header's pills, laid out from the right page's top left: the chips from the left, then the toggle track and its two halves flush right (17 Dec). */
export function layoutPlayHead(g: CanvasRenderingContext2D, f: PlayFilter): { track: { x: number; y: number; w: number; h: number }; toggle: PlayPill[]; chips: PlayPill[] } {
  const H = PLAY_HEAD
  g.font = H.font
  const tw = (s: string) => g.measureText(s).width
  const th = 24 + 2 * H.tPadY
  const sides = ["Exploration", "Tools"] as const
  const tws = sides.map((s) => tw(s) + 2 * H.tPadX)
  const trackW = tws.reduce((a, b) => a + b, 0) + H.tGap * (sides.length - 1) + 2 * H.tTrack
  const track = { x: PLAY_FIG.w - H.pad - trackW, y: H.pad, w: trackW, h: th + 2 * H.tTrack }
  let x = track.x + H.tTrack
  const toggle = sides.map((label, i) => {
    const pill = { label, x, y: H.pad + H.tTrack, w: tws[i], h: th, on: f.side === label }
    x += tws[i] + H.tGap
    return pill
  })
  const ch = 24 + 2 * H.cPadY
  const labels = ["All", ...PLAY_CHIPS]
  const widths = labels.map((l) => tw(l) + 2 * H.cPadX)
  let cx = H.pad
  const cy = H.pad + (track.h - ch) / 2
  const chips =
    f.side === "Tools"
      ? []
      : labels.map((label, i) => {
          const pill = { label, x: cx, y: cy, w: widths[i], h: ch, on: label === "All" ? !f.chip : f.chip === label }
          cx += widths[i] + H.cGap
          return pill
        })
  return { track, toggle, chips }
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
  const f: PlayFilter = { side: "Exploration", chip: null }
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
  }
  g.restore()
  const head = layoutPlayHead(g, f)
  g.font = PLAY_HEAD.font
  g.textAlign = "center"
  const pill = (p: PlayPill, bg: string | null, ink: string) => {
    if (bg) {
      g.fillStyle = bg
      g.beginPath()
      g.roundRect(p.x, p.y, p.w, p.h, p.h / 2)
      g.fill()
    }
    g.fillStyle = ink
    g.fillText(p.label, p.x + p.w / 2, midBase(g, p.y, p.h))
  }
  g.fillStyle = C.track
  g.beginPath()
  g.roundRect(head.track.x, head.track.y, head.track.w, head.track.h, head.track.h / 2)
  g.fill()
  for (const t of head.toggle) pill(t, t.on ? C.on : null, C.ink)
  for (const c of head.chips) pill(c, c.on ? C.chipOn : C.chip, c.on ? C.chipOnInk : C.ink)
  g.textAlign = "left"
  g.restore()
}

/** The fonts the right page draws with. */
export const PLAY_FONTS = [PLAY_HEAD.font, PLAY_GRID.titleFont, ...TITLE_FONTS]
