import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { STAMP_ART, STAMP_SIZE } from "./art"
import { playgroundStamps } from "../../../letter/handStamps"
import { type Art, BUILT_IN, INK_MIN, inkUsed, MAX_PRINTS, PALETTE, type Print, SOAK_MS, colorOf, mask, maskFromFile, nameOf, printCss, useTheme, drawPrint } from "./ink"
import { pat, thunk, tick, unlockStampAudio } from "./stampAudio"

/**
 * The stamp tool (Figma 193:34909, "07 · Stamp tool"; Dvija, 19 Dec): rubber stamps and one inkpad, stamped straight onto the card.
 *
 * Since 21 Dec it works and looks like the open letter's stamp (Dvija: "of letter stamp should be there in playground stamp"), keeping
 * only its own ink colours, uploads and Clear:
 * - The stamps sit in a steel holder. Click one to pick it up; it then follows the pointer. Click the holder or press Esc to put it back.
 * - It starts dry: nothing prints until it has been held on the pad, and it runs dry again after a few prints (a dry press leaves nothing).
 * - A press builds slowly (PRESS_MS), so a print fades in soft and deepens the longer it is held; prints are soft-edged with a fine grain.
 * - The pad is a brushed-steel tin with the ink inside; the colour circle on its corner still opens the ring of colours, + for your own.
 * - The stamp block: a dark rubber base whose ink rises as it soaks, and a top block in the picked ink colour with the art on it.
 * - Tips are chat bubbles on the pad and the holder while hovered, and fade by themselves after a few seconds.
 * - Sound: a thunk on every print (stampAudio.ts), a pat on the inkpad, a tick when a stamp is picked.
 *
 * Prints are kept as a list (art, ink, place, turn, pressure, ink left, seed) and drawn on a canvas, so the sheet can be resized
 * without losing them. Each art is turned once into an ink mask (its line work as alpha), tinted, broken up by pressure and ink left,
 * then by the ink's grain where it lands.
 */

/** Below this much ink the stamp is dry and prints nothing (as the letter's). */
const DRY = 0.08
/** A press deepens over this long (as the letter's). */
const PRESS_MS = 1100
/** The letter's print: soft edges, fine grain. */
const SOFT = 0.6
const FINE = 2.5
const CHALK = "#f9fafa"
const INK_DARK = "#313232"

/** A face colour that reads on a block of `bg`: chalk on a dark colour, charcoal on a light one. */
function onColor(bg: string) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(bg)
  if (!m) return CHALK
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 ? INK_DARK : CHALK
}

// ---------- Pieces ----------

/** An art's face: the Figma SVG (ink in currentColor, rubber in --sp), or an uploaded picture's mask filled with currentColor. */
function Face({ art, uid, className }: { art: Art; uid: string; className: string }) {
  const html = useMemo(() => (art.kind === "svg" ? STAMP_ART[art.i].split("§").join(`${uid}a${art.i}`) : ""), [art, uid])
  if (art.kind === "img")
    return <span className={`${className} stp-face-img`} aria-hidden style={{ ["--m" as string]: `url(${art.url})` }} />
  return <svg className={className} viewBox={`0 0 ${STAMP_SIZE} ${STAMP_SIZE}`} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />
}

/**
 * A stamp block as the letter's: the dark rubber base, its ink rising as it soaks (none at all until it is inked), and the top block,
 * here in the picked ink colour (`color`), the art on it. `press` 0..1 sinks the top.
 */
function StampBody({ art, uid, press = 0, ink, level, color }: { art: Art; uid: string; press?: number; ink: string; level: number; color: string }) {
  return (
    <span className="stp-body" style={{ ["--press" as string]: press, ["--top" as string]: color, ["--on" as string]: onColor(color) } as CSSProperties}>
      <span className="stp-base">
        <i className="stp-rim" style={{ background: ink, opacity: level >= DRY ? 0.3 + 0.7 * level : 0, height: level >= DRY ? `${4 + 26 * level}%` : "0%" }} />
      </span>
      <span className="stp-top">
        <Face art={art} uid={uid} className="stp-face" />
      </span>
    </span>
  )
}

const STEEL = `
  background:
    repeating-linear-gradient(90deg, rgb(255 255 255 / 0.05) 0 1px, rgb(0 0 0 / 0.04) 1px 2px, transparent 2px 4px),
    linear-gradient(135deg, #e7eaec 0%, #b9bec2 22%, #f1f3f4 45%, #a7adb2 68%, #d9dcde 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.8), inset 0 -2px 3px rgb(40 44 48 / 0.35), 0 2px 3px rgb(40 28 18 / 0.18), 0 10px 20px rgb(40 28 18 / 0.2);`
const GRAIN_URL = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .2 0 0 0 0 .17 0 0 0 0 .13 0 0 0 .05 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`

const CSS = `
.stp-bg { position: absolute; inset: 0; border-radius: inherit; background: var(--paper); pointer-events: none; }
/* The pad and the holder sit over the stamping surface; everywhere else the pointer goes through to it. */
.stp-wrap {
  position: relative;
  z-index: 1;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
  width: 100%;
  container-type: inline-size;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.stp-wrap .stp-inkpad { pointer-events: auto; }
/* The piece fills the card's height, so the holder can sit at its foot (Dvija, 19 Dec). */
.pg-tool-live:has(> .stp-wrap) { flex: 1 1 auto; display: flex; flex-direction: column; }
.stp-wrap { flex: 1 1 auto; }
/* The stage: open card to stamp on, the inkpad lying at its lower left. */
.stp-stage { position: relative; flex: 1 1 auto; width: 100%; min-height: clamp(340px, 72cqw, 560px); margin-bottom: 24px; }

/* The stamping surface: the whole card, no paper (Dvija, 19 Dec). Prints land straight on it. */
.stp-surface {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  touch-action: none;
  outline: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.stp-surface[data-holding] { cursor: none; }
.stp-surface:focus-visible { box-shadow: inset 0 0 0 3px #2f7cf6; }
.stp-surface canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.stp-surface canvas[data-clearing] { transition: opacity 320ms ease; opacity: 0; }

/* The stamp in hand: follows the pointer anywhere on the card, its face centred on it. */
.stp-hand {
  position: absolute;
  left: 0;
  top: 0;
  width: var(--hand);
  pointer-events: none;
  opacity: 0;
  transition: opacity 140ms ease;
  will-change: transform;
  z-index: 4;
}
.stp-hand[data-on] { opacity: 1; }
.stp-hand .stp-body {
  filter: drop-shadow(0 6px 10px rgb(40 28 18 / 0.25));
  transform: rotate(var(--rot, 0deg));
  transition: filter 160ms ease, transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stp-hand[data-down] .stp-body { filter: drop-shadow(0 1px 2px rgb(40 28 18 / 0.25)); transition: filter 160ms ease, transform 70ms ease-out; }
.stp-hand[data-down] .stp-top { transition: transform 90ms ease-out; }

/* A stamp block, 181.7 / 210 as in the Figma: the top block over its base, which shows under it. */
.stp-body { position: relative; display: block; width: 100%; aspect-ratio: 181.7 / 210; container-type: inline-size; }
.stp-base, .stp-top {
  position: absolute;
  left: 0;
  width: 100%;
  aspect-ratio: 1;
  box-sizing: border-box;
  border: max(1.2px, 1.3cqw) solid #2f2f2f;
  border-radius: 11%;
}
/* The rubber underneath is dark, so the ink it soaks up shows rising in it. */
.stp-base { bottom: 0; overflow: hidden; background: #313232; }
.stp-rim { position: absolute; left: 0; right: 0; bottom: 0; transition: opacity 200ms ease, background-color 200ms ease, height 200ms ease; }
/* The top block takes the picked ink colour (Dvija, 21 Dec), its art in chalk or charcoal, whichever reads on it. */
.stp-top {
  top: 0;
  display: grid;
  place-items: center;
  background: var(--top);
  border-color: color-mix(in srgb, var(--top) 55%, #2f2f2f);
  transform: translateY(calc(var(--press, 0) * 11cqw));
  transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 260ms ease, border-color 260ms ease;
}
.stp-face { width: 80.3%; height: 80.3%; color: var(--on); --sp: transparent; overflow: visible; }
.stp-face-img {
  display: block;
  background: currentColor;
  -webkit-mask: var(--m) center / contain no-repeat;
  mask: var(--m) center / contain no-repeat;
}

/* The inkpad: the letter's brushed-steel tin (Dvija, 21 Dec), set down at a slight angle at the card's lower left, the ink inside. */
.stp-inkpad { position: absolute; left: 3%; bottom: 3%; transform: rotate(-6deg); transform-origin: 50% 100%; }
.stp-pad {
  position: relative;
  display: block;
  width: clamp(124px, 24cqw, 190px);
  aspect-ratio: 225 / 318;
  padding: 0;
  border: 0;
  border-radius: 14px;
  ${STEEL}
  cursor: pointer;
  transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stp-pad[data-holding] { cursor: none; }
.stp-pad::before { content: ""; position: absolute; inset: 9px; border-radius: 9px; background: linear-gradient(135deg, #8d9399, #c9cdd0); box-shadow: inset 0 1px 2px rgb(30 32 34 / 0.45); }
.stp-pad::after { content: ""; position: absolute; inset: 13px; border-radius: 7px; background-color: var(--ink); background-image: ${GRAIN_URL}; background-blend-mode: multiply; transition: background-color 260ms ease, filter 200ms ease; }
/* While the stamp is held on the pad, the ink under it darkens, pressed. */
.stp-pad[data-soak] { transform: scale(0.99, 0.985); }
.stp-pad[data-soak]::after { filter: brightness(0.86) saturate(1.1); }
.stp-pad:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 5px; }

/* The pad's colour picker: a circle inside its top left corner, on the ink (Dvija, 19 Dec). Hover (or tap) opens a ring of colours
   around it. */
.stp-pick { position: absolute; top: 22px; left: 22px; width: 24px; height: 24px; z-index: 5; }
.stp-pick::before { content: ""; position: absolute; inset: -40px; border-radius: 999px; pointer-events: none; }
.stp-pick[data-open]::before { pointer-events: auto; }
.stp-dot {
  position: absolute;
  inset: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  /* A rainbow, so it reads as a colour picker (Dvija, 21 Dec), with a thin rim. */
  background: conic-gradient(from 0deg, #FF5A5F, #FFB020, #FFE14D, #5BD16B, #2C98FF, #8B5CF6, #FF5AB8, #FF5A5F);
  box-shadow: 0 0 0 1px #fdfeff, 0 0 0 1.75px #2f2f2f, 0 1px 3px rgb(40 28 18 / 0.2);
  cursor: pointer;
  transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
  z-index: 2;
}
.stp-pick[data-open] .stp-dot { transform: scale(0.8); }
.stp-dot:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 5px; }
.stp-ring { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
.stp-chip {
  position: absolute;
  left: -12px;
  top: -12px;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--c);
  box-shadow: 0 0 0 2px #fdfeff, 0 1px 4px rgb(40 28 18 / 0.22);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: rotate(var(--a)) translateY(0) rotate(calc(-1 * var(--a))) scale(0.4);
  transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--i) * 18ms), opacity 160ms ease calc(var(--i) * 18ms);
}
.stp-pick[data-open] .stp-chip {
  opacity: 1;
  pointer-events: auto;
  transform: rotate(var(--a)) translateY(-46px) rotate(calc(-1 * var(--a))) scale(1);
}
.stp-chip:hover { box-shadow: 0 0 0 2px #fdfeff, 0 0 0 3.5px var(--c), 0 1px 4px rgb(40 28 18 / 0.22); }
.stp-chip[aria-checked="true"] { box-shadow: 0 0 0 2px #fdfeff, 0 0 0 3.5px #2f2f2f; }
.stp-chip:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 3px; }
.stp-chip-add { background: conic-gradient(#e2473a, #efc23a, #2e9a5f, #1f9a9a, #3b6fe0, #8656d6, #e5649c, #e2473a); display: grid; place-items: center; }
.stp-chip-add svg { color: #fdfeff; filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.5)); }
.stp-chip-add input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }

/* The foot of the card (Dvija, 19 Dec): the steel holder with the stamps, + for your own, and Clear beside it. */
.stp-bar {
  position: absolute;
  left: 50%;
  bottom: 18px;
  z-index: 2;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  display: flex;
  align-items: center;
  gap: 12px;
  user-select: none;
  white-space: nowrap;
  font: 500 13px/1 "DM Sans", system-ui, sans-serif;
}
/* The stamps' holder, as the letter's: a small steel tray they stand in. Holding one, click the holder to put it back, or press Esc. */
.stp-holder {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 10px;
  min-width: 0;
  padding: 9px 12px 11px;
  border-radius: 14px;
  ${STEEL}
}
.stp-holder::before { content: ""; position: absolute; inset: 6px; border-radius: 10px; background: linear-gradient(135deg, #8d9399, #c9cdd0); box-shadow: inset 0 1px 3px rgb(30 32 34 / 0.5); pointer-events: none; }
.stp-holder > * { position: relative; }
.stp-holder[data-holding], .stp-holder[data-holding] button { cursor: none; }
.stp-slots { display: flex; align-items: flex-end; gap: 10px; overflow-x: auto; scrollbar-width: none; padding: 4px 2px 0; margin: -4px -2px 0; }
.stp-slots::-webkit-scrollbar { display: none; }
.stp-slot { position: relative; flex: none; width: 40px; padding: 0; border: 0; background: none; cursor: pointer; transition: transform 160ms ease; }
.stp-slot:hover { transform: translateY(-3px); }
.stp-slot:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 4px; border-radius: 8px; }
/* Where the stamp in hand stood: an outline of its place, till it is put back. */
.stp-slot[aria-pressed="true"]::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; aspect-ratio: 1; border: 1.5px dashed rgb(249 250 250 / 0.9); border-radius: 8px; }
.stp-slot[aria-pressed="true"] .stp-body { visibility: hidden; }
.stp-add {
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1.5px dashed rgb(249 250 250 / 0.9);
  border-radius: 8px;
  background: none;
  color: #f9fafa;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms ease;
}
.stp-add:hover { background: rgb(249 250 250 / 0.14); }
.stp-add:active { transform: scale(0.92); }
.stp-add:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 3px; }
.stp-clear {
  flex: none;
  height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: rgb(249 250 250 / 0.55);
  box-shadow: 0 0 0 1px rgb(155 156 156 / 0.28), 0 1px 1px rgb(40 28 18 / 0.05), 0 4px 12px rgb(40 28 18 / 0.07);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #555556;
  font: inherit;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms ease;
}
.stp-bar[data-theme="dark"] .stp-clear { background: rgb(249 250 250 / 0.1); box-shadow: 0 0 0 1px rgb(249 250 250 / 0.14), 0 4px 12px rgb(6 7 7 / 0.2); color: #c4c4c5; }
.stp-clear:hover { background: rgb(249 250 250 / 0.8); }
.stp-bar[data-theme="dark"] .stp-clear:hover { background: rgb(249 250 250 / 0.16); }
.stp-clear:active { transform: scale(0.95); }
.stp-clear:disabled { opacity: 0.45; cursor: default; }
.stp-clear:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 2px; }

/* Tips as chat bubbles on the pad and on the holder while hovered (as the letter's): each pops in, stays a moment, then fades. */
.stp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; margin: 0; }
.stp-bubbles { position: absolute; display: flex; flex-direction: column; gap: 4px; width: max-content; max-width: 220px; pointer-events: none; z-index: 6; }
.stp-pad > .stp-bubbles { left: calc(100% + 10px); top: 50%; translate: 0 -50%; align-items: flex-start; rotate: 6deg; }
.stp-holder > .stp-bubbles { left: 50%; bottom: calc(100% + 10px); translate: -50% 0; align-items: center; }
.stp-bubble {
  padding: 6px 10px;
  border-radius: 12px 12px 12px 4px;
  background: #f9fafa;
  color: #313232;
  font: 500 11px/1.35 "DM Mono", ui-monospace, monospace;
  letter-spacing: 0.02em;
  box-shadow: 0 1px 2px rgb(40 28 18 / 0.2), 0 6px 14px rgb(40 28 18 / 0.22);
  transform-origin: 0 100%;
  animation: stp-bubble-pop 340ms cubic-bezier(0.34, 1.56, 0.64, 1) both, stp-bubble-out 450ms ease-in forwards;
  animation-delay: var(--d, 0ms), calc(var(--d, 0ms) + 2600ms);
}
.stp-holder .stp-bubble { border-radius: 12px; transform-origin: 50% 100%; }
@keyframes stp-bubble-out { to { opacity: 0; transform: scale(0.92); } }
@keyframes stp-bubble-pop { from { opacity: 0; transform: scale(0.6) translateY(4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .stp-pad::after, .stp-top, .stp-pad, .stp-chip, .stp-dot, .stp-slot { transition-duration: 1ms !important; transition-delay: 0ms !important; }
  .stp-bubble { animation: stp-bubble-fade 1ms both, stp-bubble-out 1ms forwards; animation-delay: 0ms, 2600ms; }
  @keyframes stp-bubble-fade { from { opacity: 0; } }
}
`

export default function Stamp() {
  const theme = useTheme()
  const uid = useId().replace(/[^\w]/g, "")
  const [arts, setArts] = useState<Art[]>(BUILT_IN)
  // Four stamps (Dvija, 21 Dec): her star and rock-on hand first, then the figure facing the wall and the Ctrl Z key.
  useEffect(() => {
    let live = true
    void playgroundStamps().then((own) => {
      if (live) setArts((list) => [...own, ...list.filter((a) => !own.some((o) => o.id === a.id))])
    })
    return () => {
      live = false
    }
  }, [])
  /** The stamp in hand (null: they all stand in the holder). */
  const [holding, setHolding] = useState<string | null>(null)
  const held = arts.find((a) => a.id === holding) ?? null
  /** The pad's colour: a palette key, or a colour of the visitor's own. */
  const [padKey, setPadKey] = useState<string>("base")
  const [custom, setCustom] = useState<string | null>(null)
  const padInk = padKey === "custom" && custom ? custom : colorOf(PALETTE.find((s) => s.key === padKey) ?? PALETTE[0], theme)
  /** The ink on the stamp: the colour it was last dabbed in (null: never inked) and how much is left. It starts dry, as the letter's. */
  const [stampColor, setStampColor] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const ink = stampColor ?? padInk
  const [count, setCount] = useState(0)
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const [press, setPress] = useState(0)
  const [soaking, setSoaking] = useState(false)
  const soakRef = useRef<{ raf: number; last: number } | null>(null)
  const [overPad, setOverPad] = useState(false)
  const [overHolder, setOverHolder] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [clearing, setClearing] = useState(false)

  const surfaceRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const liveRef = useRef<HTMLCanvasElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const prints = useRef<Print[]>([])
  const artsRef = useRef(arts)
  artsRef.current = arts
  const size = useRef({ w: 0, h: 0, dpr: 1 })
  const pressRef = useRef<{ x: number; y: number; t0: number; r: number; seed: number; raf: number; dry: boolean } | null>(null)
  const closeT = useRef(0)

  /** The print's side in device px, for the sheet's current size. */
  const printPx = () => Math.round(printCss(size.current.w) * size.current.dpr)
  const artById = (id: string) => artsRef.current.find((a) => a.id === id) ?? artsRef.current[0]

  /** Draws one print onto `g`, as the letter's prints: soft edged, with a fine grain. */
  const drawOne = (g: CanvasRenderingContext2D, pr: Print, m: HTMLCanvasElement) => {
    const { w, h, dpr } = size.current
    drawPrint(g, pr, m, w, h, dpr, SOFT, FINE)
  }

  /** Draws every kept print again (after a resize). */
  const redraw = async () => {
    const cv = canvasRef.current
    if (!cv) return
    const px = printPx()
    const list = prints.current.slice()
    const ids = [...new Set(list.map((p) => p.art))]
    const by = new Map(await Promise.all(ids.map(async (id) => [id, await mask(artById(id), px)] as const)))
    const g = cv.getContext("2d")!
    g.clearRect(0, 0, cv.width, cv.height)
    for (const pr of list) drawOne(g, pr, by.get(pr.art)!)
  }

  // Size the canvases to the sheet, in device px.
  useLayoutEffect(() => {
    const el = surfaceRef.current
    if (!el) return
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = el.clientWidth, h = el.clientHeight
      if (w === size.current.w && h === size.current.h && dpr === size.current.dpr) return
      size.current = { w, h, dpr }
      for (const cv of [canvasRef.current, liveRef.current]) {
        if (!cv) continue
        cv.width = Math.round(w * dpr)
        cv.height = Math.round(h * dpr)
      }
      handRef.current?.style.setProperty("--hand", `${printCss(w) * (181.7 / 145.885)}px`)
      void redraw()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Warm the held art's mask so the first print is instant.
  useEffect(() => {
    if (held && size.current.w) void mask(held, printPx())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held])

  const local = (e: { clientX: number; clientY: number }) => {
    const r = surfaceRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const moveHand = (x: number, y: number, p = 0) => {
    const el = handRef.current
    if (!el) return
    const w = el.offsetWidth
    // The face's centre is on the pointer: the top block is square, its face centred in it, and it sinks by the press.
    el.style.transform = `translate(${x - w / 2}px, ${y - w / 2 - p * 0.11 * w}px)`
  }

  // In hand, the stamp follows the pointer anywhere over the card: over the sheet, the pad and the holder alike.
  useEffect(() => {
    if (!holding) return
    const onMove = (e: PointerEvent) => {
      const el = surfaceRef.current
      if (!el || pressRef.current) return
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left, y = e.clientY - r.top
      setHover(x >= 0 && y >= 0 && x <= r.width && y <= r.height)
      moveHand(x, y)
    }
    window.addEventListener("pointermove", onMove)
    return () => window.removeEventListener("pointermove", onMove)
  }, [holding])

  const printAt = (s: { x: number; y: number; r: number; seed: number }, p: number): Print => {
    const { w, h } = size.current
    return { art: held!.id, ink, x: s.x / w, y: s.y / h, r: s.r, p, level, seed: s.seed }
  }

  /** The print under the stamp while it is held: redrawn as the pressure builds. */
  const live = async (pr: Print, s: object) => {
    const cv = liveRef.current
    if (!cv || !held) return
    const m = await mask(held, printPx())
    if (pressRef.current !== s) return
    const g = cv.getContext("2d")!
    g.clearRect(0, 0, cv.width, cv.height)
    drawOne(g, pr, m)
  }

  /** As the letter's: a press comes in light and deepens, eased, over PRESS_MS. */
  const pressure = (t0: number) => {
    const t = Math.min(1, (performance.now() - t0) / PRESS_MS)
    return 0.08 + 0.92 * (1 - (1 - t) * (1 - t))
  }

  const dry = stampColor === null || level < DRY

  const begin = (x: number, y: number) => {
    if (!held) return
    unlockStampAudio()
    setOpen(false)
    const state = { x, y, t0: performance.now(), r: (Math.random() - 0.5) * 28, seed: Math.random(), raf: 0, dry }
    pressRef.current = state
    // Each press comes down at its own angle (Dvija, 19 Dec): the stamp in hand turns to it, and the print takes it.
    handRef.current?.style.setProperty("--rot", `${state.r}deg`)
    setDown(true)
    thunk(0.45 + 0.55 * level)
    let last = -1
    const step = () => {
      const s = pressRef.current
      if (!s || s !== state) return
      const p = pressure(s.t0)
      setPress(p)
      moveHand(s.x, s.y, p)
      // Dry, it presses but leaves nothing. Otherwise the live print is redrawn when the pressure has moved enough to show.
      if (!s.dry && (p - last > 0.06 || (p === 1 && last !== 1))) {
        last = p
        void live(printAt(s, p), s)
      }
      if (p < 1) s.raf = requestAnimationFrame(step)
    }
    step()
  }

  const end = () => {
    const s = pressRef.current
    if (!s || !held) return
    cancelAnimationFrame(s.raf)
    pressRef.current = null
    const pr = printAt(s, pressure(s.t0))
    setDown(false)
    setPress(0)
    handRef.current?.style.setProperty("--rot", "0deg")
    moveHand(s.x, s.y, 0)
    if (s.dry) return
    // Each print uses some ink, down to none: then it is dry and back to the pad.
    // Too little left to print is none at all, so the base never shows ink that will not stamp.
    setLevel((l) => (l - inkUsed(pr.p) < DRY ? 0 : l - inkUsed(pr.p)))
    prints.current.push(pr)
    if (prints.current.length > MAX_PRINTS) {
      prints.current.shift()
      void redraw()
    } else {
      void mask(held, printPx()).then((m) => {
        const g = canvasRef.current?.getContext("2d")
        if (g) drawOne(g, pr, m)
        const lc = liveRef.current
        lc?.getContext("2d")?.clearRect(0, 0, lc.width, lc.height)
      })
    }
    setCount(prints.current.length)
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || clearing || !held) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y } = local(e)
    setHover(true)
    moveHand(x, y)
    begin(x, y)
  }

  // Keyboard: with a stamp in hand, Enter or Space stamps somewhere on the sheet, held for pressure like a press.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if ((e.key !== "Enter" && e.key !== " ") || e.repeat || pressRef.current || !held) return
    e.preventDefault()
    const { w, h } = size.current
    const x = w * (0.3 + Math.random() * 0.6)
    const y = h * (0.15 + Math.random() * 0.55)
    setHover(true)
    moveHand(x, y)
    begin(x, y)
  }
  const onKeyUp = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") end()
  }

  /**
   * The stamp on the pad: pressing puts it down in the ink at once, and it soaks up more the longer it is held (SOAK_MS from dry to
   * full). Another colour first replaces what was on it, so it starts from nearly dry. Only with a stamp in hand.
   */
  const soakStart = () => {
    if (soakRef.current || !held) return
    unlockStampAudio()
    pat()
    if (stampColor !== null && stampColor !== padInk) setLevel(INK_MIN)
    setStampColor(padInk)
    setSoaking(true)
    const st = { raf: 0, last: performance.now() }
    soakRef.current = st
    const step = (now: number) => {
      if (soakRef.current !== st) return
      const dt = now - st.last
      st.last = now
      setLevel((l) => Math.min(1, l + dt / SOAK_MS))
      st.raf = requestAnimationFrame(step)
    }
    st.raf = requestAnimationFrame(step)
  }
  const soakEnd = () => {
    const st = soakRef.current
    if (!st) return
    cancelAnimationFrame(st.raf)
    soakRef.current = null
    setSoaking(false)
  }
  useEffect(() => () => soakEnd(), [])

  // ---------- Picking up and putting back ----------
  const pickUp = (id: string, e: ReactMouseEvent) => {
    e.stopPropagation()
    unlockStampAudio()
    tick()
    const { x, y } = local(e)
    setHolding((h) => (h === id ? null : id))
    setHover(true)
    requestAnimationFrame(() => moveHand(x, y))
  }
  const putBack = () => {
    if (!holding) return
    end()
    soakEnd()
    setHolding(null)
    setHover(false)
  }
  // Esc puts the stamp in hand back (and only then is it kept from the card's own Esc).
  useEffect(() => {
    if (!holding) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || open) return
      e.stopImmediatePropagation()
      e.preventDefault()
      putBack()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, open])

  // The picker opens on hover (with a short grace on leaving, so the pointer can cross to a colour) and on tap or Enter.
  const openPick = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return
    window.clearTimeout(closeT.current)
    setOpen(true)
  }
  const leavePick = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return
    window.clearTimeout(closeT.current)
    closeT.current = window.setTimeout(() => setOpen(false), 220)
  }
  useEffect(() => () => window.clearTimeout(closeT.current), [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      setOpen(false)
    }
    const onDocDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(".stp-pick")) setOpen(false)
    }
    window.addEventListener("keydown", onKey, true)
    window.addEventListener("pointerdown", onDocDown, true)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("pointerdown", onDocDown, true)
    }
  }, [open])

  const pickColor = (key: string) => {
    unlockStampAudio()
    setPadKey(key)
    tick()
  }
  const onCustom = (e: ChangeEvent<HTMLInputElement>) => {
    setCustom(e.target.value)
    setPadKey("custom")
  }

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || !file.type.startsWith("image/")) return
    try {
      const { src, url } = await maskFromFile(file)
      const id = `u${Date.now()}`
      const name = file.name.replace(/\.[^.]+$/, "") || "Your stamp"
      setArts((list) => [...list, { id, kind: "img", src, url, name }])
      // A new picture goes straight into the hand, ready to ink.
      setHolding(id)
      tick()
    } catch {
      // A file the browser cannot read as a picture: nothing is added.
    }
  }

  const clear = () => {
    if (!prints.current.length) return
    setClearing(true)
    window.setTimeout(() => {
      prints.current = []
      const cv = canvasRef.current
      cv?.getContext("2d")?.clearRect(0, 0, cv.width, cv.height)
      setCount(0)
      setClearing(false)
    }, 330)
  }

  const padName = padKey === "custom" ? "your own colour" : nameOf(PALETTE.find((s) => s.key === padKey) ?? PALETTE[0], theme).toLowerCase()
  const chips = [...PALETTE.map((s) => ({ key: s.key, label: nameOf(s, theme), color: colorOf(s, theme) })), { key: "add", label: "Your own colour", color: custom ?? "" }]

  // Suggestions, not orders (as the letter's). What is about ink sits on the pad, what is about the stamp on its holder.
  const padTips = !holding
    ? ["Ink for a stamp, once one’s in hand"]
    : level >= 1 && stampColor === padInk
      ? ["All done"]
      : soaking
        ? ["Soaking it up…"]
        : dry
          ? ["Looks a little dry", "Hold it here for a moment?"]
          : stampColor !== padInk
            ? ["A new colour, if you hold it here"]
            : ["A touch more ink, if you like"]
  const holderTips = !holding
    ? ["Fancy leaving a mark?"]
    : dry
      ? ["It can rest back here anytime"]
      : ["A mark on the card, maybe?", "It can rest back here when you’re done"]
  const bubbles = (tips: string[]) => (
    <div className="stp-bubbles" aria-hidden key={tips[0]}>
      {tips.map((t, i) => (
        <span key={t} className="stp-bubble" style={{ ["--d" as string]: `${i * 140}ms` } as CSSProperties}>
          {t}
        </span>
      ))}
    </div>
  )

  return (
    <>
      <style>{CSS}</style>
      <div className="stp-bg" aria-hidden />
      <div
        ref={surfaceRef}
        className="stp-surface"
        data-theme={theme}
        data-holding={held ? "" : undefined}
        data-cursor-hide={held ? "" : undefined}
        role="application"
        tabIndex={0}
        aria-label={held ? `Stamping area. Click to stamp the ${held.name} stamp; hold longer for a darker print. Enter also stamps.` : "Stamping area. Pick a stamp from the holder first."}
        onPointerEnter={(e) => {
          if (!held) return
          setHover(true)
          const { x, y } = local(e)
          moveHand(x, y)
        }}
        onPointerDown={onDown}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={end}
      >
        <canvas ref={canvasRef} data-clearing={clearing || undefined} aria-hidden />
        <canvas ref={liveRef} aria-hidden />
      </div>
      <div ref={wrapRef} className="stp-wrap" data-theme={theme}>
        <div className="stp-stage">
          <div className="stp-inkpad" style={{ ["--ink" as string]: padInk } as CSSProperties}>
            <button
              type="button"
              className="stp-pad"
              aria-label={`Inkpad, ${padName}. Hold the stamp on it to ink it; hold longer for more ink`}
              data-soak={soaking || undefined}
              data-holding={held ? "" : undefined}
              data-cursor-hide={held ? "" : undefined}
              onPointerDown={(e) => {
                if (e.button !== 0) return
                try {
                  e.currentTarget.setPointerCapture(e.pointerId)
                } catch {
                  // No live pointer to capture (a synthetic event): the press still counts.
                }
                soakStart()
              }}
              onPointerUp={soakEnd}
              onPointerCancel={soakEnd}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
                  e.preventDefault()
                  soakStart()
                }
              }}
              onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && soakEnd()}
              onBlur={soakEnd}
              onPointerEnter={() => setOverPad(true)}
              onPointerLeave={() => {
                soakEnd()
                setOverPad(false)
              }}
            >
              {overPad && !open ? bubbles(padTips) : null}
            </button>
            <div className="stp-pick" data-open={open || undefined} onPointerEnter={openPick} onPointerLeave={leavePick}>
              <button
                type="button"
                className="stp-dot"
                aria-label="Inkpad colour"
                aria-expanded={open}
                title="Change the ink"
                onClick={() => setOpen((o) => !o)}
              />
              <div className="stp-ring" role="radiogroup" aria-label="Ink colour">
                {chips.map((c, i) => {
                  const a = (360 / chips.length) * i
                  const style = { ["--a" as string]: `${a}deg`, ["--i" as string]: i, ["--c" as string]: c.color } as CSSProperties
                  if (c.key === "add")
                    return (
                      <label key="add" className="stp-chip stp-chip-add" style={style} title="Your own colour" aria-checked={padKey === "custom"}>
                        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                          <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        <input type="color" aria-label="Your own colour" tabIndex={open ? 0 : -1} value={custom ?? "#3b6fe0"} onChange={onCustom} />
                      </label>
                    )
                  return (
                    <button
                      key={c.key}
                      type="button"
                      role="radio"
                      className="stp-chip"
                      aria-checked={padKey === c.key}
                      aria-label={`${c.label} ink`}
                      title={c.label}
                      tabIndex={open ? 0 : -1}
                      style={style}
                      onClick={() => pickColor(c.key)}
                    />
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="stp-bar" data-theme={theme}>
        <div
          className="stp-holder"
          data-holding={held ? "" : undefined}
          data-cursor-hide={held ? "" : undefined}
          onClick={putBack}
          onPointerEnter={() => setOverHolder(true)}
          onPointerLeave={() => setOverHolder(false)}
        >
          <div className="stp-slots" role="group" aria-label="Stamps">
            {arts.map((a) => (
              <button
                key={a.id}
                type="button"
                className="stp-slot"
                aria-pressed={holding === a.id}
                aria-label={holding === a.id ? `Put the ${a.name} stamp back` : `Pick up the ${a.name} stamp`}
                onClick={(e) => pickUp(a.id, e)}
              >
                <StampBody art={a} uid={`${uid}b`} ink={ink} level={0} color={padInk} />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="stp-add"
            aria-label="Add your own artwork"
            title="Add your own artwork"
            onClick={(e) => {
              e.stopPropagation()
              fileRef.current?.click()
            }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onUpload} />
          {overHolder ? bubbles(holderTips) : null}
        </div>
        <button type="button" className="stp-clear" onClick={clear} disabled={!count || clearing}>
          Clear
        </button>
      </div>
      {/* Read out for screen readers; on screen the tips are chat bubbles on the pad and holder. */}
      <p className="stp-sr" aria-live="polite">
        {[...holderTips, ...padTips].join(". ")}
      </p>
      {/* The stamp in hand, following the pointer */}
      <div ref={handRef} className="stp-hand" data-on={(held && (hover || down || soaking)) || undefined} data-down={down || soaking || undefined} aria-hidden>
        {held ? <StampBody art={held} uid={`${uid}h`} press={soaking ? 1 : press} ink={ink} level={level} color={padInk} /> : null}
      </div>
    </>
  )
}
