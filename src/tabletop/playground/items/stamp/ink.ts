import { useEffect, useState } from "react"
import { STAMP_ART, STAMP_SIZE } from "./art"

/**
 * The stamp tool's ink: the themes, the palette, the arts, and how a print is made (Stamp.tsx draws them live, StampCover.tsx draws
 * the Playground cover). An art becomes an ink mask (its line work as alpha), which is tinted, broken up by pressure and ink left,
 * turned into place, then bitten by the ink's grain where it lands.
 */

export type Theme = "light" | "dark"
export const LINE: Record<Theme, string> = { light: "#2f2f2f", dark: "#fdfeff" }
export const RUBBER: Record<Theme, string> = { light: "#fdfeff", dark: "#2f2f2f" }

/** The ring of colours on the pad's picker. The first is the theme's own ink: charcoal on a light page, chalk on a dark one. */
export type Swatch = { key: string; label: string; color: string | Record<Theme, string> }
export const PALETTE: Swatch[] = [
  { key: "base", label: "Charcoal", color: { light: "#2f2f2f", dark: "#f1efe9" } },
  { key: "red", label: "Red", color: "#e2473a" },
  { key: "orange", label: "Orange", color: "#f08a2c" },
  { key: "yellow", label: "Yellow", color: "#efc23a" },
  { key: "green", label: "Green", color: "#2e9a5f" },
  { key: "teal", label: "Teal", color: "#1f9a9a" },
  { key: "blue", label: "Blue", color: "#3b6fe0" },
  { key: "purple", label: "Purple", color: "#8656d6" },
  { key: "pink", label: "Pink", color: "#e5649c" },
]
export const colorOf = (s: Swatch, t: Theme) => (typeof s.color === "string" ? s.color : s.color[t])
export const nameOf = (s: Swatch, t: Theme) => (s.key === "base" && t === "dark" ? "Chalk" : s.label)

/** A stamp's art: one of the Figma's (two kept, plus Dvija's star and rock-on hand, built as pictures), or a picture the visitor uploaded (its ink mask, 400 square). */
export type Art = { id: string; name: string } & ({ kind: "svg"; i: number } | { kind: "img"; src: HTMLCanvasElement; url: string })
export const BUILT_IN: Art[] = STAMP_ART.map((_, i) => ({ id: `s${i}`, kind: "svg", i, name: i === 1 ? "Undo key" : "Facing the wall" }))

/** A print's size: small and dainty (Dvija, 19 Dec), a tenth of the card's width within these bounds, in CSS px. */
export const printCss = (w: number) => Math.min(76, Math.max(52, w * 0.085))
/** How long a press takes to reach full pressure. */
export const FULL_MS = 520
/** The ink each print uses, and the least a print can have. About six prints from full to faint. */
export const INK_USE = 0.15
/**
 * Ink a print takes, by how hard (how long) it was pressed (Dvija, 22 Dec): a quick tap takes a little and prints light, a long press
 * takes more and prints rich. Never more than is on the stamp. From full: about four long presses, or ten quick taps.
 */
export const inkUsed = (p: number) => 0.04 + 0.21 * p
export const INK_MIN = 0.1
/** Holding the stamp on the pad soaks up ink: from dry to full in this long. A quick tap takes up only a little. */
export const SOAK_MS = 1100
/** The most prints kept; the oldest go first. */
export const MAX_PRINTS = 400
/** The ink's grain tile, in CSS px. */
export const GRAIN = 140

export type Print = { art: string; ink: string; x: number; y: number; r: number; p: number; level: number; seed: number }

export function useTheme(): Theme {
  const read = (): Theme => (document.documentElement.dataset.deskTheme === "dark" ? "dark" : "light")
  const [t, setT] = useState<Theme>(read)
  useEffect(() => {
    const mo = new MutationObserver(() => setT(read()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-desk-theme"] })
    return () => mo.disconnect()
  }, [])
  return t
}

// ---------- Ink masks ----------

export const TEXT_RE = /<text transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)"[^>]*>([^<]*)<\/text>/g

/** Luminance to alpha: dark becomes solid ink, light becomes nothing. `soft` widens the ramp for photos. */
export function lumToAlpha(g: CanvasRenderingContext2D, px: number, lo = 0, hi = 1) {
  const d = g.getImageData(0, 0, px, px)
  const a = d.data
  for (let i = 0; i < a.length; i += 4) {
    const lum = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255
    const ink = Math.min(1, Math.max(0, (hi - lum) / (hi - lo)))
    a[i] = a[i + 1] = a[i + 2] = 0
    a[i + 3] = Math.round(ink * 255)
  }
  g.putImageData(d, 0, 0)
}

/** One art's ink mask at `px` square, cached. Art 6's words are set on the canvas in Jersey 10 (an SVG drawn as an image cannot load
 *  web fonts). */
export const masks = new Map<string, Promise<HTMLCanvasElement>>()
export function mask(art: Art, px: number): Promise<HTMLCanvasElement> {
  const k = `${art.id}@${px}`
  const hit = masks.get(k)
  if (hit) return hit
  const job = (async () => {
    const c = document.createElement("canvas")
    c.width = c.height = px
    const g = c.getContext("2d", { willReadFrequently: true })!
    if (art.kind === "img") {
      g.drawImage(art.src, 0, 0, px, px)
      return c
    }
    const src = STAMP_ART[art.i].split("§").join(`m${art.i}`)
    const texts = [...src.matchAll(TEXT_RE)]
    const body = src.replace(TEXT_RE, "").split("currentColor").join("#000").split("var(--sp)").join("#fff")
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${STAMP_SIZE} ${STAMP_SIZE}">${body}</svg>`
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    await img.decode()
    g.fillStyle = "#fff"
    g.fillRect(0, 0, px, px)
    g.drawImage(img, 0, 0, px, px)
    if (texts.length) {
      const s = px / STAMP_SIZE
      await document.fonts.load(`${24.414 * s}px "Jersey 10"`).catch(() => undefined)
      g.fillStyle = "#000"
      g.textAlign = "center"
      g.textBaseline = "middle"
      g.font = `${24.414 * s}px "Jersey 10", monospace`
      for (const m of texts) {
        g.save()
        g.translate(parseFloat(m[1]) * s, parseFloat(m[2]) * s)
        g.rotate((parseFloat(m[3]) * Math.PI) / 180)
        g.fillText(m[4], 0, 0)
        g.restore()
      }
    }
    lumToAlpha(g, px)
    return c
  })()
  masks.set(k, job)
  job.catch(() => masks.delete(k))
  return job
}

/** An uploaded picture turned into a stamp's ink mask: fitted into a square with a margin, its dark parts kept as ink. */
export async function maskFromFile(file: File): Promise<{ src: HTMLCanvasElement; url: string }> {
  const href = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = href
    await img.decode()
    const px = 400
    const c = document.createElement("canvas")
    c.width = c.height = px
    const g = c.getContext("2d", { willReadFrequently: true })!
    // A transparent picture sits on white, so its clear parts are no ink.
    g.fillStyle = "#fff"
    g.fillRect(0, 0, px, px)
    const w = img.naturalWidth || px, h = img.naturalHeight || px
    const k = (px * 0.86) / Math.max(w, h)
    g.drawImage(img, (px - w * k) / 2, (px - h * k) / 2, w * k, h * k)
    lumToAlpha(g, px, 0.25, 0.82)
    return { src: c, url: c.toDataURL("image/png") }
  } finally {
    URL.revokeObjectURL(href)
  }
}

// ---------- Noise: the print's patchiness and the ink's grain ----------

/** A tiling value-noise field, `n` square, from octaves of [cells, weight]. */
export function valueNoise(n: number, octaves: [number, number][]): Float32Array {
  const f = new Float32Array(n * n)
  for (const [cells, amp] of octaves) {
    const g = new Float32Array(cells * cells).map(() => Math.random())
    const step = n / cells
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const gx = x / step, gy = y / step
        const x0 = Math.floor(gx) % cells, y0 = Math.floor(gy) % cells
        const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells
        const tx = gx - Math.floor(gx), ty = gy - Math.floor(gy)
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty)
        const top = g[y0 * cells + x0] * (1 - sx) + g[y0 * cells + x1] * sx
        const bot = g[y1 * cells + x0] * (1 - sx) + g[y1 * cells + x1] * sx
        f[y * n + x] += amp * (top * (1 - sy) + bot * sy)
      }
  }
  return f
}

export const NOISE_N = 256
export let blotches: Float32Array | null = null
export const blotchField = () => (blotches ??= valueNoise(NOISE_N, [[8, 0.5], [32, 0.3], [128, 0.2]]))

/**
 * The ink's texture, one tile at device px, laid in paper space so neighbouring prints share it: what it takes out of each print.
 * Deep pits drop the ink altogether; elsewhere it thins a little, so a print reads mottled, like ink pressed into paper fibre.
 */
export let grainCache: { n: number; bite: HTMLCanvasElement } | null = null
const fineGrains = new Map<string, { n: number; bite: HTMLCanvasElement }>()
/** `fine` above 1 makes the specks smaller (more noise cells in the same tile); the Playground stamp uses 1. */
export function grain(dpr: number, fine = 1) {
  const n = Math.round(GRAIN * dpr)
  if (fine === 1 && grainCache?.n === n) return grainCache
  const fk = `${n}@${fine}`
  const hitFine = fine !== 1 ? fineGrains.get(fk) : undefined
  if (hitFine) return hitFine
  const f = valueNoise(n, [[Math.round((GRAIN / 2.5) * fine), 0.5], [Math.round((GRAIN / 10) * fine), 0.32], [Math.round(5 * fine), 0.18]])
  const bite = document.createElement("canvas")
  bite.width = bite.height = n
  const bg = bite.getContext("2d")!
  const B = bg.createImageData(n, n)
  for (let i = 0; i < n * n; i++) {
    const v = f[i] + (Math.random() - 0.5) * 0.22
    const pit = Math.min(1, Math.max(0, (0.42 - v) / 0.14))
    const mottle = Math.min(1, Math.max(0, 1 - v)) * 0.32
    B.data[i * 4 + 3] = Math.round(Math.max(pit * 0.85, mottle) * 255)
  }
  bg.putImageData(B, 0, 0)
  if (fine !== 1) {
    const made = { n, bite }
    fineGrains.set(fk, made)
    return made
  }
  grainCache = { n, bite }
  return grainCache
}

/** One print, tinted and broken up by pressure and ink left, on its own canvas (not yet turned or grained). */
export function printCanvas(m: HTMLCanvasElement, pr: Print, soft = 0, fine = 1): HTMLCanvasElement {
  const px = m.width
  const c = document.createElement("canvas")
  c.width = c.height = px
  const g = c.getContext("2d", { willReadFrequently: true })!
  g.drawImage(m, 0, 0)
  g.globalCompositeOperation = "source-in"
  g.fillStyle = pr.ink
  g.fillRect(0, 0, px, px)
  // Patchiness: where the blotches are below the cut, the ink thins out. A light tap or a dry stamp cuts deep.
  const n = blotchField()
  const cut = (0.62 - 0.5 * pr.p + 0.32 * (1 - pr.level)) * (1 - soft) - 0.2 * soft
  const ox = Math.floor(pr.seed * 9973) % NOISE_N
  const oy = Math.floor(pr.seed * 7919) % NOISE_N
  const d = g.getImageData(0, 0, px, px)
  const a = d.data
  const k = (256 / px) * fine
  const strength = (0.62 + 0.38 * pr.p) * (0.4 + 0.6 * pr.level)
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++) {
      const i = (y * px + x) * 4 + 3
      if (!a[i]) continue
      const v = n[((Math.floor(y * k) + oy) % NOISE_N) * NOISE_N + ((Math.floor(x * k) + ox) % NOISE_N)]
      const keep = Math.min(1, Math.max(0, (v - cut) / 0.14))
      a[i] = Math.round(a[i] * keep * strength)
    }
  g.putImageData(d, 0, 0)
  return c
}

/** Draws one print onto `g`, on a surface `w` by `h` CSS px at `dpr`: turned into place, then bitten by the ink's grain where it lands.
 *  `soft` (0 to 1) smooths it: fewer blotches and a lighter grain; `fine` makes its specks smaller (the letter's envelope uses both). */
export function drawPrint(g: CanvasRenderingContext2D, pr: Print, m: HTMLCanvasElement, w: number, h: number, dpr: number, soft = 0, fine = 1) {
  const c = printCanvas(m, pr, soft, fine)
  const px = c.width
  const D = Math.ceil(px * 1.42)
  const cx = pr.x * w * dpr, cy = pr.y * h * dpr
  const bx = Math.round(cx - D / 2), by = Math.round(cy - D / 2)
  const t = document.createElement("canvas")
  t.width = t.height = D
  const tg = t.getContext("2d")!
  tg.translate(cx - bx, cy - by)
  tg.rotate((pr.r * Math.PI) / 180)
  tg.drawImage(c, -px / 2, -px / 2)
  tg.setTransform(1, 0, 0, 1, 0, 0)
  const gr = grain(dpr, fine)
  tg.globalCompositeOperation = "destination-out"
  tg.globalAlpha = 1 - soft
  const sx = -(((bx % gr.n) + gr.n) % gr.n), sy = -(((by % gr.n) + gr.n) % gr.n)
  for (let y = sy; y < D; y += gr.n) for (let x = sx; x < D; x += gr.n) tg.drawImage(gr.bite, x, y)
  g.drawImage(t, bx, by)
}

