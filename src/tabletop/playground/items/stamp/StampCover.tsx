import { useEffect, useRef } from "react"
import { BUILT_IN, PALETTE, colorOf, drawPrint, mask, type Print } from "./ink"
import { playgroundStamps } from "../../../letter/handStamps"

/**
 * The stamp tool's cover on the Playground grid (Dvija, 19 Dec): the card filled with prints, every stamp in a mix of inks, each
 * turned a little, drawn with the tool's own ink (pressure, ink left, grain). A loose grid with jitter keeps the cover full without
 * clumps, and no print shares its art or ink with the one to its left or above it. Seeded, so the cover is the same on every visit. Always the light look, whatever the theme (Dvija, 19 Dec).
 */

/** A small seeded random source (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SEED = 19122026

export default function StampCover({ active: _active }: { active?: boolean }) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const box = boxRef.current
    const cv = cvRef.current
    if (!box || !cv) return
    let run = 0
    const draw = async () => {
      const id = ++run
      const w = box.clientWidth, h = box.clientHeight
      if (!w || !h) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      // Big prints, about two and a half across the cover, so it reads bold at grid size (Dvija, 21 Dec: more dramatic).
      const size = Math.max(90, w * 0.42)
      const px = Math.round(size * dpr)
      const all = [...(await playgroundStamps()), ...BUILT_IN]
      const ms = await Promise.all(all.map((a) => mask(a, px)))
      if (id !== run) return
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      const g = cv.getContext("2d")!
      g.clearRect(0, 0, cv.width, cv.height)
      const rand = rng(SEED)
      const step = size * 0.92
      const cols = Math.ceil(w / step) + 1
      const rows = Math.ceil(h / step) + 1
      const ox = (w - (cols - 1) * step) / 2
      const oy = (h - (rows - 1) * step) / 2
      const arts: number[][] = []
      const inks: number[][] = []
      const pick = (n: number, avoid: (number | undefined)[]) => {
        let k = Math.floor(rand() * n)
        for (let t = 0; t < n && avoid.includes(k); t++) k = (k + 1) % n
        return k
      }
      for (let r = 0; r < rows; r++) {
        arts.push([])
        inks.push([])
        for (let c = 0; c < cols; c++) {
          const art = pick(all.length, [arts[r][c - 1], arts[r - 1]?.[c], arts[r - 1]?.[c + 1]])
          const ink = pick(PALETTE.length, [inks[r][c - 1], inks[r - 1]?.[c], inks[r - 1]?.[c + 1]])
          arts[r][c] = art
          inks[r][c] = ink
          const x = ox + c * step + (rand() - 0.5) * step * 0.45 + (r % 2 ? step * 0.35 : 0)
          const y = oy + r * step + (rand() - 0.5) * step * 0.45
          const pr: Print = {
            art: all[art].id,
            ink: colorOf(PALETTE[ink], "light"),
            x: x / w,
            y: y / h,
            r: (rand() - 0.5) * 36,
            // Pressed hard with a full pad: bold, dark ink (Dvija, 21 Dec).
            p: 0.92 + rand() * 0.08,
            level: 0.92 + rand() * 0.08,
            seed: rand(),
          }
          drawPrint(g, pr, ms[art], w, h, dpr, 0.6, 2.5)
        }
      }
    }
    void draw()
    const ro = new ResizeObserver(() => void draw())
    ro.observe(box)
    return () => {
      run++
      ro.disconnect()
    }
  }, [])

  return (
    <span ref={boxRef} className="stp-cover" aria-hidden style={{ position: "absolute", inset: 0, display: "block", background: "var(--paper, #f9fafa)" }}>
      <canvas ref={cvRef} style={{ display: "block", width: "100%", height: "100%" }} />
    </span>
  )
}
