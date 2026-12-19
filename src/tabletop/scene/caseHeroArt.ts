import { Children, isValidElement, type ReactNode } from "react"
import * as THREE from "three"
import { PAGE_COLOR } from "../bookPose.ts"
import { WORK_ROWS, rowBySlug } from "../workIndex.ts"
import {
  FH as SPREAD_FH,
  FW as SPREAD_FW,
  hasSpread,
} from "../views/spread/spreadContent.ts"
import { paperColor } from "../paper.ts"
import { PLAY_PROJECTS, type PlayProject } from "../playground/projects.ts"
import { SLIDES } from "../playground/hacksvitSlides.ts"
import { WORK_LEFT_BG, WORK_LEFT_FIG, WORK_LEFT_SRC, WX_FONTS, loadRowIcons, paintWorkIndex } from "../views/workIndexArt.ts"
import { TITLES, TITLE_FONTS, paintSpreadTitle } from "../views/spreadTitle.ts"
import { drawTitleText } from "../type/titleCanvas.ts"
import { ABOUT_FONT, ABOUT_PAGE_SRC, ABOUT_POLAROID, paintAboutLeft, paintAboutRight } from "../views/aboutPage.ts"
import { PLAY_FONTS, PLAY_LEFT_SRC, paintPlayLeft, paintPlayRight, playDeskDark, type PlayColors } from "../views/playPage.ts"
import { WRITING_FONTS, WRITING_PAGE_SRC, paintWritingLeft, paintWritingRight, writingDark } from "../views/writingArt.ts"

/**
 * The case's two page textures for the open book's hero pages: the hero image on the left, the title, tag and short description on
 * the right, set in the site's type (the title face, DM Sans text, DM Mono tag) on the cool page white. Drawn once
 * per case on a canvas (the image and the fonts arrive later and redraw it). All of the words come from the case's own data:
 * the project's title, year and type, the Work index's tag, and the first sentence of its TL;DR.
 */

const INK = "#18191a"
const MUTED = "#626262"
const DESIGN_W = 578 // the open page's width in CSS px at the reading size; every measurement below is in these px
const TEX_W = 1280

export type HeroContent = {
  title: string
  tag: string
  year: string
  lede: string
  heroSrc: string
  heroBg: string
  heroClip: string
  aspect: number
  /** The button's words when the case study is on another site ("" for the usual "Read the case study"). */
  externalLabel: string
}

/** `rightPlain` is the right page without the drawn "Read the case study" pill, for when the real case-study hero shows (no button there). */
type Pair = {
  left: THREE.CanvasTexture
  right: THREE.CanvasTexture
  rightPlain: THREE.CanvasTexture
}
const cache = new Map<string, Pair>()
/** Pairs that are fully drawn, and those already sent to the graphics card. */
const ready = new Set<Pair>()
const uploaded = new Set<Pair>()

/** All the text inside a React node, as the page shows it. */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (isValidElement(node))
    return textOf((node.props as { children?: ReactNode }).children)
  return ""
}

/** The TL;DR band's highlighted statement: the first paragraph of the case's "tldr" section. */
function ledeOf(
  sections: { id: string; children?: ReactNode }[] | undefined,
): string {
  const band = sections?.find((s) => s.id === "tldr")?.children
  if (!isValidElement(band)) return ""
  const first = Children.toArray(
    (band.props as { children?: ReactNode }).children,
  ).find((k) => isValidElement(k) && k.type === "p")
  return first ? textOf(first).replace(/\s+/g, " ").trim() : ""
}

/** The words and art of a case's hero pages (also what the phone sheet's project page shows). Null for an unknown slug. */
export async function heroContentFor(
  slug: string,
): Promise<HeroContent | null> {
  const [{ PROJECTS, cardImage }, { sectionsFor }] = await Promise.all([
    import("../caseStudy/projects"),
    import("../caseStudy/caseStudySections"),
  ])
  const p = PROJECTS.find((x) => x.slug === slug)
  if (!p) return null
  return {
    title: p.title ?? p.name,
    tag: rowBySlug(slug)?.tag ?? p.type ?? "",
    year: p.year ?? "",
    lede: p.lede ?? ledeOf(sectionsFor(slug)),
    heroSrc: cardImage(p),
    heroBg: p.heroBg ?? "",
    heroClip: p.heroClip ?? "",
    aspect: p.heroAspect ?? 0.65,
    externalLabel: p.externalUrl ? (p.externalLabel ?? "Open case study") : "",
  }
}

function wrap(
  g: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const out: string[] = []
  let line = ""
  for (const word of text.split(" ")) {
    const t = line ? `${line} ${word}` : word
    if (line && g.measureText(t).width > maxW) {
      out.push(line)
      line = word
    } else line = t
  }
  if (line) out.push(line)
  return out
}

/** Blank paper in the page's own colour (`paperColor`: the dark one only for Bind Desk, so a turn into or out of it never flashes the wrong page). */
function blank(w: number, h: number, color: string = PAGE_COLOR) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const g = c.getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  return { c, g }
}

/** Baseline offset from the middle of a line box of height `lh`, for the current font (CSS centres the glyphs' ascent + descent in it). */
function lineBase(g: CanvasRenderingContext2D, lh: number) {
  const m = g.measureText("Hg")
  const a = m.fontBoundingBoxAscent
  const d = m.fontBoundingBoxDescent
  return -lh / 2 + (lh - (a + d)) / 2 + a
}

function setLetterSpacing(g: CanvasRenderingContext2D, px: number) {
  ;(g as unknown as { letterSpacing: string }).letterSpacing = `${px}px`
}

function drawRight(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  c: HeroContent,
  pill = true,
) {
  const f = W / DESIGN_W
  g.fillStyle = PAGE_COLOR
  g.fillRect(0, 0, W, H)
  g.textBaseline = "alphabetic"
  const left = 46 * f
  const right = W - 46 * f // the right margin: the left margin's, so the text block is centred on the page
  let y = 56 * f // the top margin: the left page's bottom margin for its hero (56)

  // The tag, in the small outlined pill the index gives it, and the year in the case's own mono caps.
  g.font = `400 ${12 * f}px "DM Mono", monospace`
  setLetterSpacing(g, 0.4 * f)
  const label = c.tag.toUpperCase()
  const pw = g.measureText(label).width + 24 * f
  const ph = 26 * f
  if (label) {
    g.strokeStyle = INK
    g.lineWidth = 1.2 * f
    g.beginPath()
    g.roundRect(left, y, pw, ph, ph / 2)
    g.stroke()
    g.fillStyle = INK
    g.fillText(label, left + 12 * f, y + ph / 2 + 4.2 * f)
  }
  if (c.year) {
    g.fillStyle = MUTED
    g.fillText(c.year, left + (label ? pw + 14 * f : 0), y + ph / 2 + 4.2 * f)
  }
  setLetterSpacing(g, 0)
  y += ph + 34 * f

  // The title in the title face, as the case study's H1 (700, -0.01em).
  g.fillStyle = INK
  g.font = `700 ${34 * f}px "DM Sans", ui-sans-serif, system-ui, sans-serif`
  setLetterSpacing(g, -0.01 * 34 * f)
  const lines = wrap(g, c.title, right - left)
  y += 30 * f
  for (const l of lines) {
    drawTitleText(g, l, left, y, 34 * f, 700, 2 * f)
    y += 36 * f
  }
  setLetterSpacing(g, 0)

  // The short description, DM Sans body.
  y += 6 * f
  g.font = `400 ${16 * f}px "DM Sans", ui-sans-serif, system-ui, sans-serif`
  g.fillStyle = INK
  for (const l of wrap(g, c.lede, right - left)) {
    g.fillText(l, left, y + 16 * f)
    y += 24 * f
  }
  if (pill) drawReadPill(g, W, H, c.externalLabel || "Read the case study")
}

/** The page's width in the HTML views' design px (the Work spread's bled width over two), and its height: the 3D page's own. */
export const PAGE_H_DP = 1.136 * 575
const SPREAD_H_DP = 621
const SPREAD_W_DP = 989
const BLEED_DP = 0.0295 * SPREAD_W_DP

/** The "Read the case study" button as the HTML draws it (right 118, bottom 34 on the right page, ink pill), so the turning leaf carries it. The real button lies exactly over it. */
function drawReadPill(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  label: string,
) {
  const pw = PAGE_H_DP / (H / W)
  const f = W / pw
  const oy = (PAGE_H_DP - SPREAD_H_DP) / 2
  g.save()
  g.setTransform(f, 0, 0, f, 0, oy * f)
  g.textBaseline = "alphabetic"
  setLetterSpacing(g, 0)
  g.font = `600 15px "DM Sans", ui-sans-serif, system-ui, sans-serif`
  const gap = 0.35 * 15
  const tw = g.measureText(label).width
  const aw = g.measureText("\u2197").width
  const bw = 40 + tw + gap + aw
  const bh = 42
  const x = pw - 118 - bw
  const y = SPREAD_H_DP - 34 - bh
  g.fillStyle = "#212121"
  g.beginPath()
  g.roundRect(x, y, bw, bh, bh / 2)
  g.fill()
  g.fillStyle = PAGE_COLOR
  const base = y + bh / 2 + lineBase(g, 15)
  g.fillText(label, x + 20, base)
  g.fillText("\u2197", x + 20 + tw + gap, base)
  g.restore()
}

function drawLeft(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  c: HeroContent,
  img: HTMLImageElement | null,
) {
  const f = W / DESIGN_W
  g.fillStyle = PAGE_COLOR
  g.fillRect(0, 0, W, H)
  // The hero, low on the page and toward the spine (the sketch's orange box), on its own backdrop colour.
  const bw = DESIGN_W * 0.8 * f
  const bh = bw * c.aspect
  const bx = W - 44 * f - bw
  const by = H - 56 * f - bh
  g.save()
  g.beginPath()
  g.roundRect(bx, by, bw, bh, 12 * f)
  g.clip()
  g.fillStyle = c.heroBg || "#ECEEF2"
  g.fillRect(bx, by, bw, bh)
  if (img && img.naturalWidth > 0) {
    // The art is clipped to its product window, as the case page's own hero does (`inset(t r b l round ...)`).
    const m =
      /inset\(\s*([\d.]+)%\s+([\d.]+)%\s+([\d.]+)%\s+([\d.]+)%(?:\s+round\s+([\d.]+)%(?:\s*\/\s*([\d.]+)%)?)?/.exec(
        c.heroClip,
      )
    if (m) {
      const [t, r, b, l] = [1, 2, 3, 4].map((i) => parseFloat(m[i]) / 100)
      const rx = ((parseFloat(m[5] ?? "0") || 0) / 100) * bw
      const ry = ((parseFloat(m[6] ?? m[5] ?? "0") || 0) / 100) * bh
      g.beginPath()
      g.roundRect(
        bx + l * bw,
        by + t * bh,
        bw * (1 - l - r),
        bh * (1 - t - b),
        [Math.max(rx, ry)],
      )
      g.clip()
    }
    // Cover the box without distorting the art.
    const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight)
    const dw = img.naturalWidth * k
    const dh = img.naturalHeight * k
    g.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh)
  }
  g.restore()
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image()
    img.onload = () => done(img)
    img.onerror = () => done(null)
    img.src = src
  })
}

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

/* ---------- The sections' own pages: the Work index, Playground and About, drawn static so a page turn to or from them carries real pages ---------- */

export const SECTION_KEYS = [
  "section:work",
  "section:playground",
  "section:about",
  "section:writing",
] as const
export const isSectionKey = (k: string) => k.startsWith("section:")
const INK_HTML = "#212121"

type Fonts = { ready: Promise<unknown> }
const fontsFor = (list: string[]): Fonts => ({
  ready: Promise.all(list.map((f) => document.fonts?.load(f).catch(() => []))),
})

/** Baseline of the first line of a block whose line box is `lh` tall, from the block's top, for the current font. */
function topBase(g: CanvasRenderingContext2D, lh: number) {
  return lineBase(g, lh) + lh / 2
}

function textLines(
  g: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  top: number,
  lh: number,
) {
  const b = topBase(g, lh)
  lines.forEach((l, i) => g.fillText(l, x, top + i * lh + b))
  return lines.length * lh
}

// ---- Work index ----
const WS_W = SPREAD_W_DP * (1 + 2 * 0.0295)

let workLeftArt: HTMLImageElement | null = null
function drawWorkIndex(g: CanvasRenderingContext2D) {
  // The closed index (WorkSpread.tsx, workSpread.css), so a page turn carries the same page: the left page the CASE STUDIES page, the right page INDEX
  // at the top and all eight rows stacked at the bottom over the footer strip, each row's foot under the next. views/workIndexArt.ts draws it
  // from workSpread.css's own numbers, in the CSS's --u (the Figma's frame px); k desk px go to one of them (a page is 1238.5 wide).
  const PW = WS_W / 2
  const k = PW / SPREAD_FW
  // The rows end on the 3D page's own bottom edge, which lies PAGE_H_DP - SPREAD_H_DP below the spread area's: work in page px, the page's top at 0.
  const oy = (PAGE_H_DP - SPREAD_H_DP) / 2
  g.save()
  g.translate(0, -oy)
  g.fillStyle = PAGE_COLOR
  g.fillRect(0, 0, WS_W, PAGE_H_DP)
  // The left page at rest (WorkSpread's .ws-rest): the CASE STUDIES frame, covering the page, its title live.
  g.save()
  g.beginPath()
  g.rect(0, 0, PW, PAGE_H_DP)
  g.clip()
  g.fillStyle = WORK_LEFT_BG
  g.fillRect(0, 0, PW, PAGE_H_DP)
  const kl = Math.max(PW / WORK_LEFT_FIG.w, PAGE_H_DP / WORK_LEFT_FIG.h)
  g.translate((PW - WORK_LEFT_FIG.w * kl) / 2, (PAGE_H_DP - WORK_LEFT_FIG.h * kl) / 2)
  g.scale(kl, kl)
  if (workLeftArt) g.drawImage(workLeftArt, 0, 0, WORK_LEFT_FIG.w, WORK_LEFT_FIG.h)
  paintSpreadTitle(g, TITLES.work)
  g.restore()
  g.save()
  g.beginPath()
  g.rect(PW, 0, PW, PAGE_H_DP)
  g.clip()
  g.translate(PW, 0)
  g.scale(k, k)
  paintWorkIndex(g, PAGE_H_DP / k, null)
  g.restore()
  g.restore()
}

// ---- Playground ----
const POPPINS = `Poppins, "DM Sans", ui-sans-serif, system-ui, sans-serif`
const SPACE_MONO = `"Space Mono", ui-monospace, monospace`
const DM = `"DM Sans", ui-sans-serif, system-ui, sans-serif`

/** One line of mixed-font runs, from `x` (left) or ending at `x` (right), on baseline `y`. */
function runLine(
  g: CanvasRenderingContext2D,
  runs: { t: string; font: string }[],
  x: number,
  y: number,
  align: "left" | "right",
) {
  const widths = runs.map((r) => {
    g.font = r.font
    return g.measureText(r.t).width
  })
  let at = align === "left" ? x : x - widths.reduce((a, b) => a + b, 0)
  runs.forEach((r, i) => {
    g.font = r.font
    g.fillText(r.t, at, y)
    at += widths[i]
  })
}

/** CSS object-position ("50% 20%") as two shares, centred when none. */
function posOf(pos: string | undefined): [number, number] {
  const m = /([\d.]+)%\s+([\d.]+)%/.exec(pos ?? "")
  return m ? [parseFloat(m[1]) / 100, parseFloat(m[2]) / 100] : [0.5, 0.5]
}

function coverImage(
  g: CanvasRenderingContext2D,
  im: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  pos: [number, number] = [0.5, 0.5],
) {
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight)
  const dw = im.naturalWidth * s
  const dh = im.naturalHeight * s
  g.drawImage(im, x + (w - dw) * pos[0], y + (h - dh) * pos[1], dw, dh)
}

/**
 * HackSVIT's thumbnail at rest (HacksvitThumb.tsx, hacksvitThumb.css; Figma 206:44545, 613 x 865 at 1 design px = 1 unit): the dark poster,
 * the slogans in grey, the labels in white and, in the middle frame (388 x 523), the slideshow's first picture.
 */
export const HACKSVIT_THUMB = { w: 613, h: 865 }
function drawHacksvit(g: CanvasRenderingContext2D, imgs: Imgs) {
  const W = 613, H = 865
  g.fillStyle = "#141414"
  g.fillRect(0, 0, W, H)
  g.textBaseline = "alphabetic"
  setLetterSpacing(g, 0)
  // The slogans: 64 / 1, Poppins 600 for the word, 200 italic for "the", Space Mono 700 italic for the last word, a light 100 for the rest.
  const big = (w: number, italic = false) => `${italic ? "italic " : ""}${w} 64px ${POPPINS}`
  g.fillStyle = "#494949"
  g.font = big(600)
  const tb = topBase(g, 64)
  runLine(g, [{ t: "HACK", font: big(600) }, { t: " ", font: big(100) }, { t: "the", font: big(200, true) }], 24, 24 + tb, "left")
  runLine(g, [{ t: "FUTURE", font: `italic 700 64px ${SPACE_MONO}` }], 24, 24 + 64 + tb, "left")
  const bTop = H - 24 - 128
  runLine(g, [{ t: "CODE", font: big(600) }, { t: " ", font: big(100) }, { t: "the", font: big(200, true) }], W - 24, bTop + tb, "right")
  runLine(g, [{ t: "CHANGE", font: `italic 700 64px ${SPACE_MONO}` }, { t: ".", font: big(100) }], W - 24, bTop + 64 + tb, "right")
  // The labels: 12, 600, +0.03em, two stacked 12 apart: top right ("36 Hours", "2022", left-aligned in their column), bottom left.
  g.fillStyle = "#f4f4f2"
  g.font = `600 12.023px ${POPPINS}`
  setLetterSpacing(g, 0.03 * 12)
  const m = g.measureText("Hg")
  const lh = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
  const base = m.fontBoundingBoxAscent
  g.textAlign = "left"
  const colW = g.measureText("36 Hours").width
  g.fillText("36 Hours", W - 24 - colW, 24 + base)
  g.fillText("2022", W - 24 - colW, 24 + lh + 12 + base)
  g.fillText("HACKSVIT 2022", 24, H - 24 - 2 * lh - 12 + base)
  g.fillText("Hackathon identity design", 24, H - 24 - lh + base)
  setLetterSpacing(g, 0)
  // The frame on the slideshow's first picture (no nudge or tilt yet).
  g.save()
  g.beginPath()
  g.rect(113, 171, 388, 523)
  g.clip()
  g.fillStyle = "#e9e7e2"
  g.fillRect(113, 171, 388, 523)
  const first = imgs.get(SLIDES[0].src)
  if (first && first.naturalWidth > 0) coverImage(g, first, 113, 171, 388, 523)
  g.restore()
}

/** A cover's still for the drawn page: a looping clip (loop.mp4) has its first frame beside it as poster.jpg. */
const coverStill = (src: string) => src.replace(/loop\.(mp4|webm)$/, "poster.jpg")


// ---- About ----
type Imgs = Map<string, HTMLImageElement | null>

/** Word wrap as CSS does it: at spaces, and after a hyphen. */
function wrapCss(
  g: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const out: string[] = []
  let line = ""
  for (const word of text.split(" ")) {
    const pieces = word.match(/[^-]+-?|-/g) ?? [word]
    pieces.forEach((piece, i) => {
      const t = line
        ? i === 0
          ? `${line} ${piece}`
          : `${line}${piece}`
        : piece
      if (line && g.measureText(t).width > maxW) {
        out.push(line)
        line = piece
      } else line = t
    })
  }
  if (line) out.push(line)
  return out
}

/** Draws one page (left or right) of a section's spread onto a texture canvas: the spread is laid out in the HTML views' design px, then placed as the 3D page frames it. */
function paintSection(
  key: string,
  side: "left" | "right",
  L: ReturnType<typeof blank>,
  W: number,
  H: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const g = L.g
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = PAGE_COLOR
  g.fillRect(0, 0, W, H)
  const pw = PAGE_H_DP / (H / W)
  const f = W / pw
  const spine =
    key === "section:work" || key === "section:playground"
      ? WS_W / 2
      : SPREAD_W_DP / 2
  const tx = side === "left" ? pw - spine : -spine
  const ty = (PAGE_H_DP - SPREAD_H_DP) / 2
  g.setTransform(f, 0, 0, f, tx * f, ty * f)
  g.save()
  draw(g)
  g.restore()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.textAlign = "start"
  void BLEED_DP
}

/** The section pages that carry the site's theme, redrawn in place (the same canvases, marked for upload) when `<html data-theme>` changes. */
const themeRedraws = new Map<string, () => void>()
let themeWatch: MutationObserver | null = null
function onThemeChange(key: string, redraw: () => void) {
  themeRedraws.set(key, redraw)
  if (themeWatch || typeof MutationObserver === "undefined") return
  themeWatch = new MutationObserver(() => themeRedraws.forEach((f) => f()))
  themeWatch.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  })
}

async function buildSection(
  key: string,
  pair: Pair,
  L: ReturnType<typeof blank>,
  R: ReturnType<typeof blank>,
  W: number,
  H: number,
) {
  const done = (g: (c: CanvasRenderingContext2D) => void) => {
    paintSection(key, "left", L, W, H, g)
    paintSection(key, "right", R, W, H, g)
    pair.left.needsUpdate = true
    pair.right.needsUpdate = true
    pair.rightPlain.needsUpdate = true
  }
  if (key === "section:work") {
    const [art] = await Promise.all([loadImage(WORK_LEFT_SRC), fontsFor([...WX_FONTS, ...TITLE_FONTS]).ready, loadRowIcons()])
    workLeftArt = art
    // The page's paper follows the desk's theme (paper.ts RIGHT_PAGE), so it is redrawn when that changes.
    const redraw = () => done(drawWorkIndex)
    redraw()
    if (typeof MutationObserver !== "undefined")
      new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-desk-theme"] })
    // The index's left page at rest is the CASE STUDIES page (a project's left page shows only while its row is hovered).
  } else if (key === "section:playground") {
    // As About and Writing: each canvas is one printed page, drawn straight onto it (Dvija's Figma spread, views/playPage.ts). The right
    // page's colours follow the desk's light/dark switch (<html data-desk-theme>), so it is redrawn when that changes.
    let art: HTMLImageElement | null = null
    let imgs: Imgs = new Map()
    const pic = (g: CanvasRenderingContext2D, p: PlayProject, x: number, y: number, w: number, h: number, c: PlayColors) => {
      g.fillStyle = c.soon
      g.fillRect(x, y, w, h)
      if (p.thumb === "hacksvit") {
        g.save()
        g.translate(x, y)
        g.scale(w / HACKSVIT_THUMB.w, h / HACKSVIT_THUMB.h)
        drawHacksvit(g, imgs)
        g.restore()
      } else if (p.cover) {
        const im = imgs.get(coverStill(p.cover.src))
        if (im && im.naturalWidth > 0) coverImage(g, im, x, y, w, h, posOf(p.cover.pos))
      } else {
        g.fillStyle = c.soonInk
        g.font = `500 24px "DM Mono", ui-monospace, monospace`
        setLetterSpacing(g, 0.04 * 24)
        g.textAlign = "center"
        g.fillText("COMING SOON", x + w / 2 + (0.04 * 24) / 2, y + h / 2 + lineBase(g, 24))
        g.textAlign = "left"
        setLetterSpacing(g, 0)
      }
    }
    const redraw = () => {
      paintPlayLeft(L.g, W, H, art)
      paintPlayRight(R.g, W, H, playDeskDark(), pic)
      pair.left.needsUpdate = true
      pair.right.needsUpdate = true
      pair.rightPlain.needsUpdate = true
    }
    redraw()
    const srcs = [SLIDES[0].src, ...PLAY_PROJECTS.flatMap((p) => (p.cover && !p.thumb ? [coverStill(p.cover.src)] : []))]
    const [a, loaded] = await Promise.all([
      loadImage(PLAY_LEFT_SRC),
      Promise.all(srcs.map(async (src) => [src, await loadImage(src)] as const)),
      fontsFor([...PLAY_FONTS, '500 24px "DM Mono"', "600 128px Poppins", "100 128px Poppins", "italic 200 128px Poppins", "600 12px Poppins", 'italic 700 128px "Space Mono"']).ready,
    ])
    art = a
    imgs = new Map(loaded) as Imgs
    redraw()
    if (typeof MutationObserver !== "undefined")
      new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-desk-theme"] })
  } else if (key === "section:about") {
    // As Writing: each canvas is one printed page, drawn straight onto it (Dvija's Figma spread, views/aboutPage.ts).
    let art: HTMLImageElement | null = null
    let polaroid: HTMLImageElement | null = null
    const redraw = () => {
      paintAboutLeft(L.g, W, H, art, polaroid)
      paintAboutRight(R.g, W, H)
      pair.left.needsUpdate = true
      pair.right.needsUpdate = true
      pair.rightPlain.needsUpdate = true
    }
    redraw()
    ;[art, polaroid] = await Promise.all([loadImage(ABOUT_PAGE_SRC), loadImage(ABOUT_POLAROID.src), fontsFor([ABOUT_FONT]).ready])
    redraw()
    if (typeof MutationObserver !== "undefined")
      new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-desk-theme"] })
  } else if (key === "section:writing") {
    // Each canvas is one printed page, which the HTML page covers too, so these draw straight onto it (no spread transform).
    // The right page follows the desk's light/dark switch (<html data-desk-theme>), so it is redrawn when that changes.
    let art: HTMLImageElement | null = null
    const redraw = () => {
      paintWritingLeft(L.g, W, H, art)
      paintWritingRight(R.g, W, H, writingDark())
      pair.left.needsUpdate = true
      pair.right.needsUpdate = true
      pair.rightPlain.needsUpdate = true
    }
    redraw()
    ;[art] = await Promise.all([loadImage(WRITING_PAGE_SRC), fontsFor(WRITING_FONTS).ready])
    redraw()
    if (typeof MutationObserver !== "undefined")
      new MutationObserver(redraw).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-desk-theme"],
      })
  }
}

/** The two page textures for a case (cached). They start as blank paper and fill in as the data, the image and the fonts arrive. `aspect` is the page's height over its width. */
export function caseHeroTextures(slug: string, aspect: number): Pair {
  const hit = cache.get(slug)
  if (hit) return hit
  const W = TEX_W
  const H = Math.round(W * aspect)
  const sectionKey = isSectionKey(slug)
  const tone = paperColor(slug)
  const toneR = paperColor(slug, "right")
  const L = blank(W, H, tone)
  const R = blank(W, H, toneR)
  const RP = sectionKey ? R : blank(W, H, toneR)
  const right = texture(R.c)
  const pair = {
    left: texture(L.c),
    right,
    rightPlain: sectionKey ? right : texture(RP.c),
  }
  cache.set(slug, pair)
  if (sectionKey) {
    void buildSection(slug, pair, L, R, W, H).then(() => ready.add(pair))
    return pair
  }
  if (hasSpread(slug)) {
    // The four project spreads (Figma, 10 Dec): the left page of each, and the one shared right page, drawn by spreadArt from the same numbers as the HTML.
    const touch = () => {
      pair.left.needsUpdate =
        pair.right.needsUpdate =
        pair.rightPlain.needsUpdate =
          true
    }
    void import("../views/spread/spreadArt.ts")
      .then((m) =>
        m.paintSpreadPages(slug, { left: L, right: R, plain: RP }, W, H, touch),
      )
      .then(() => ready.add(pair))
    return pair
  }
  void (async () => {
    const content = await heroContentFor(slug)
    if (!content) return
    const img = loadImage(content.heroSrc)
    const fonts = Promise.all(
      [
        '700 34px "DM Sans"',
        'italic 700 32px "Aleo"',
        '400 16px "DM Sans"',
        '400 12px "DM Mono"',
      ].map((f) => document.fonts?.load(f).catch(() => [])),
    )
    drawLeft(L.g, W, H, content, null)
    pair.left.needsUpdate = true
    await fonts
    drawRight(R.g, W, H, content)
    drawRight(RP.g, W, H, content, false)
    pair.right.needsUpdate = true
    pair.rightPlain.needsUpdate = true
    const loaded = await img
    drawLeft(L.g, W, H, content, loaded)
    pair.left.needsUpdate = true
    ready.add(pair)
  })()
  return pair
}

/** The 3D pages' height over width (the book's page plane), which every texture is drawn for. */
export const PAGE_ASPECT = 1.136 / (0.92 - 0.014 / 2)

/** Draws every available case's pages, and the three sections', ahead of time (called once the Work index is up or the book is open), a few at a time so no frame stalls. */
export function preloadCaseHeroes(aspect: number) {
  const keys = [
    ...WORK_ROWS.filter((r) => r.available).map((r) => r.slug),
    ...SECTION_KEYS,
  ]
  keys.forEach((k, i) =>
    window.setTimeout(() => caseHeroTextures(k, aspect), i * 40),
  )
}

/** One finished page texture, if there is one (to warm shaders with). */
export function anyReadyTexture(): THREE.Texture | null {
  for (const pair of ready) return pair.left
  return null
}

/** Sends one finished page pair to the graphics card per call (so the first turn does not stall on building mipmaps). Call each frame once the book is open. */
export function warmCaseHeroes(gl: {
  initTexture?: (t: THREE.Texture) => void
}) {
  for (const pair of ready) {
    if (uploaded.has(pair)) continue
    uploaded.add(pair)
    gl.initTexture?.(pair.left)
    gl.initTexture?.(pair.right)
    gl.initTexture?.(pair.rightPlain)
    return
  }
}

/** The two page canvases of a case (what the textures are made from), for the hover peel to crop the page beneath a corner and the back of the sheet from. */
export function pageCanvases(
  slug: string,
  aspect: number,
): { left: HTMLCanvasElement; right: HTMLCanvasElement } {
  const pair = caseHeroTextures(slug, aspect)
  return {
    left: pair.left.image as HTMLCanvasElement,
    right: pair.right.image as HTMLCanvasElement,
  }
}
