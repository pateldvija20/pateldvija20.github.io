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
  type PointerEvent as ReactPointerEvent,
} from "react"
import { STAMP_ART, STAMP_SIZE } from "./art"
import { type Art, BUILT_IN, FULL_MS, INK_MIN, INK_USE, LINE, MAX_PRINTS, PALETTE, type Print, RUBBER, SOAK_MS, colorOf, mask, maskFromFile, nameOf, printCss, useTheme, drawPrint } from "./ink"
import { pat, thunk, tick, unlockStampAudio } from "./stampAudio"

/**
 * The stamp tool (Figma 193:34909, "07 · Stamp tool"; Dvija, 19 Dec): rubber stamps and one inkpad, stamped straight onto the card.
 *
 * Decided with Dvija (19 Dec):
 * - Over the card the picked stamp follows the cursor (it is the cursor); a click stamps.
 * - Holding the press is pressure: the stamp's top sinks further and the print grows fuller and darker. A quick tap leaves a light,
 *   patchy print.
 * - One inkpad, large and set down at a slight angle at the card's lower left. Pressing on it puts the stamp down in the ink at once,
 *   and the longer it is held the more ink it soaks up (a quick tap takes a little). The stamp takes the pad's colour. Each print uses
 *   some ink ("ink depletion"), so after five or six the prints are faint and it is back to the pad.
 * - The pad's colour: a small circle on its corner. Hovering it (or tapping it) opens a ring of colours around it, with a + for any
 *   colour of your own. Changing the pad's colour does not change the stamp until it is dabbed.
 * - The art: a glass bar under the stage, like the other Playground pieces' bars. The ten stamps, a + to upload your own picture (its
 *   dark parts become the rubber; kept only for this visit), and Clear to wipe the sheet.
 * - No paper (Dvija, 19 Dec): the prints land on the card itself, and the texture is in the ink: each print is mottled and broken
 *   by a grain, as ink pressed into paper fibre is. The stamp is small and dainty.
 * - Sound: a thunk on every print (stampAudio.ts), a pat on the inkpad, a tick when a stamp is picked.
 *
 * Prints are kept as a list (art, ink, place, turn, pressure, ink left, seed) and drawn on a canvas, so the sheet can be resized
 * without losing them. Each art is turned once into an ink mask (its line work as alpha), tinted, broken up by pressure and ink left,
 * then by the ink's grain where it lands.
 *
 * The theme follows the site's (data-desk-theme on <html>): stamps and pad are white rubber with charcoal lines in light and the
 * reverse in dark, as in the Figma.
 */

// ---------- Pieces ----------

/** An art's face: the Figma SVG (ink in currentColor, rubber in --sp), or an uploaded picture's mask filled with currentColor. */
function Face({ art, uid, className }: { art: Art; uid: string; className: string }) {
  const html = useMemo(() => (art.kind === "svg" ? STAMP_ART[art.i].split("§").join(`${uid}a${art.i}`) : ""), [art, uid])
  if (art.kind === "img")
    return <span className={`${className} stp-face-img`} aria-hidden style={{ ["--m" as string]: `url(${art.url})` }} />
  return <svg className={className} viewBox={`0 0 ${STAMP_SIZE} ${STAMP_SIZE}`} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />
}

/** A stamp body as in the Figma's stampbody: a base, and the top block with the art on its face. `press` 0..1 sinks the top. */
function StampBody({ art, uid, press = 0, ink, level }: { art: Art; uid: string; press?: number; ink: string; level: number }) {
  return (
    <span className="stp-body" style={{ ["--press" as string]: press }}>
      <span className="stp-base">
        <i className="stp-rim" style={{ background: ink, opacity: 0.3 + 0.7 * level, height: `${3 + 11 * level}%` }} />
      </span>
      <span className="stp-top">
        <Face art={art} uid={uid} className="stp-face" />
      </span>
    </span>
  )
}

const CSS = `
.stp-bg { position: absolute; inset: 0; border-radius: inherit; background: var(--paper); pointer-events: none; }
.stp-wrap, .stp-surface, .stp-bar { --sl: ${LINE.light}; --sr: ${RUBBER.light}; }
.stp-wrap[data-theme="dark"], .stp-surface[data-theme="dark"], .stp-bar[data-theme="dark"] { --sl: ${LINE.dark}; --sr: ${RUBBER.dark}; }
/* The pad and the bar sit over the stamping surface; everywhere else the pointer goes through to it. */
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
/* The piece fills the card's height, so the bar can sit at its foot (Dvija, 19 Dec). */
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
  cursor: none;
  touch-action: none;
  outline: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.stp-surface:focus-visible { box-shadow: inset 0 0 0 3px #2f7cf6; }
.stp-surface canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.stp-surface canvas[data-clearing] { transition: opacity 320ms ease; opacity: 0; }
.stp-hint {
  position: absolute;
  inset: 22px 0 auto;
  margin: 0;
  text-align: center;
  font: 500 13px/1.3 "DM Sans", system-ui, sans-serif;
  color: color-mix(in srgb, var(--sl) 50%, transparent);
  pointer-events: none;
  transition: opacity 300ms ease;
}

/* The stamp in hand: follows the pointer over the card, its face centred on it. */
.stp-hand {
  position: absolute;
  left: 0;
  top: 0;
  width: var(--hand);
  pointer-events: none;
  opacity: 0;
  transition: opacity 140ms ease;
  will-change: transform;
  z-index: 2;
}
.stp-hand[data-on] { opacity: 1; }
.stp-hand .stp-body {
  filter: drop-shadow(0 6px 10px rgb(40 28 18 / 0.18));
  transform: rotate(var(--rot, 0deg));
  transition: filter 160ms ease, transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stp-hand[data-down] .stp-body { transition: filter 160ms ease, transform 70ms ease-out; }
.stp-hand[data-down] .stp-body { filter: drop-shadow(0 1px 2px rgb(40 28 18 / 0.2)); }

/* A stamp body, 181.7 / 210 as in the Figma: the top block over its base, which shows under it. */
.stp-body { position: relative; display: block; width: 100%; aspect-ratio: 181.7 / 210; container-type: inline-size; }
.stp-base, .stp-top {
  position: absolute;
  left: 0;
  width: 100%;
  aspect-ratio: 1;
  box-sizing: border-box;
  border: max(1.2px, calc(2.21 / 181.7 * 100cqw)) solid var(--sl);
  border-radius: 11%;
  background: var(--sr);
}
.stp-base { bottom: 0; overflow: hidden; }
/* The ink on the rubber, seen at the base's foot: it rises as the stamp soaks up ink and drops as prints use it. */
.stp-rim { position: absolute; left: 0; right: 0; bottom: 0; height: 9%; transition: opacity 200ms ease, background-color 200ms ease, height 200ms ease; }
.stp-top {
  top: 0;
  display: grid;
  place-items: center;
  transform: translateY(calc(var(--press, 0) * 11cqw));
  transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stp-hand[data-down] .stp-top { transition: transform 90ms ease-out; }
.stp-face { width: 80.3%; height: 80.3%; color: var(--sl); --sp: var(--sr); overflow: visible; }
.stp-face-img {
  display: block;
  background: currentColor;
  -webkit-mask: var(--m) center / contain no-repeat;
  mask: var(--m) center / contain no-repeat;
}

/* The inkpad: Figma's Inkpad, larger and set down at a slight angle (Dvija, 19 Dec). The pad is the ink; clicking it dabs the stamp. */
.stp-inkpad { position: absolute; left: 2%; bottom: 2%; transform: rotate(-8deg); transform-origin: 50% 100%; }
.stp-pad {
  position: relative;
  display: block;
  width: clamp(124px, 25cqw, 196px);
  box-shadow: 0 2px 3px rgb(40 28 18 / 0.08), 0 10px 22px rgb(40 28 18 / 0.1);
  aspect-ratio: 401.5 / 663.8;
  padding: 0;
  border: 1.5px solid var(--sl);
  border-radius: 12px;
  background: var(--sr);
  /* Over the pad the stamp hovering on it is the cursor, as over the card. */
  cursor: none;
  transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stp-pad::after { content: ""; position: absolute; inset: 13px; border-radius: 8px; background: var(--ink); transition: background-color 260ms ease, filter 200ms ease; }
/* While the stamp is held on the pad, the ink under it darkens, pressed. */
.stp-pad[data-soak] { transform: scale(0.99, 0.985); }
.stp-pad[data-soak]::after { filter: brightness(0.84) saturate(1.15); }

/* The stamp over the pad (Dvija, 19 Dec): it hovers there while the pointer is on the pad. The moment you press it goes down into the
   ink and stays there while you hold, soaking up more the longer you hold; letting go lifts it. */
.stp-dabber {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--hand);
  pointer-events: none;
  z-index: 3;
  opacity: 0;
  transform: translate(-50%, -43%) translateY(-14px);
  transition: opacity 160ms ease, transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.stp-dabber[data-near], .stp-dabber[data-soak] { opacity: 1; }
.stp-dabber[data-soak] { transform: translate(-50%, -43%); transition: opacity 160ms ease, transform 90ms ease-out; }
.stp-dabber .stp-body { filter: drop-shadow(0 6px 8px rgb(40 28 18 / 0.2)); transition: filter 160ms ease; }
.stp-dabber[data-soak] .stp-body { filter: drop-shadow(0 1px 2px rgb(40 28 18 / 0.2)); }
.stp-dabber[data-soak] .stp-top { transform: translateY(11cqw); transition: transform 90ms ease-out; }
/* The face takes on the ink while it sits in it. */
.stp-dabber .stp-top::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--ink);
  opacity: 0;
  pointer-events: none;
  transition: opacity 400ms ease;
}
.stp-dabber[data-soak] .stp-top::after { opacity: 0.26; transition: opacity ${SOAK_MS}ms ease-out; }
.stp-pad:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 5px; }
.stp-pad-tip {
  position: absolute;
  left: 50%;
  top: -24px;
  transform: translateX(-50%);
  font: 500 12px/1 "DM Sans", system-ui, sans-serif;
  color: color-mix(in srgb, var(--sl) 55%, transparent);
  white-space: nowrap;
  pointer-events: none;
}

/* The pad's colour picker: a circle inside its top left corner, on the ink (Dvija, 19 Dec). Hover (or tap) opens a ring of colours
   around it. */
.stp-pick { position: absolute; top: 20px; left: 20px; width: 24px; height: 24px; z-index: 5; }
.stp-pick::before { content: ""; position: absolute; inset: -40px; border-radius: 999px; pointer-events: none; }
.stp-pick[data-open]::before { pointer-events: auto; }
.stp-dot {
  position: absolute;
  inset: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  /* A rainbow, so it reads as a colour picker (Dvija, 21 Dec), with a thinner rim than before. */
  background: conic-gradient(from 0deg, #FF5A5F, #FFB020, #FFE14D, #5BD16B, #2C98FF, #8B5CF6, #FF5AB8, #FF5A5F);
  box-shadow: 0 0 0 1px var(--sr), 0 0 0 1.75px var(--sl), 0 1px 3px rgb(40 28 18 / 0.2);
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
  box-shadow: 0 0 0 2px var(--sr), 0 1px 4px rgb(40 28 18 / 0.22);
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
.stp-chip:hover { box-shadow: 0 0 0 2px var(--sr), 0 0 0 3.5px var(--c), 0 1px 4px rgb(40 28 18 / 0.22); }
.stp-chip[aria-checked="true"] { box-shadow: 0 0 0 2px var(--sr), 0 0 0 3.5px var(--sl); }
.stp-chip:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 3px; }
.stp-chip-add { background: conic-gradient(#e2473a, #efc23a, #2e9a5f, #1f9a9a, #3b6fe0, #8656d6, #e5649c, #e2473a); display: grid; place-items: center; }
.stp-chip-add svg { color: #fdfeff; filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.5)); }
.stp-chip-add input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }

/* The art bar: a glass bar under the stage, as on the other Playground pieces: the stamps, + for your own, and Clear. */
/* The art bar sits at the card's foot (Dvija, 19 Dec), outside the card's padding. */
.stp-bar {
  position: absolute;
  left: 50%;
  bottom: 18px;
  z-index: 2;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  box-sizing: border-box;
  user-select: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px 6px 16px;
  border-radius: 999px;
  white-space: nowrap;
  background: rgb(249 250 250 / 0.55);
  box-shadow: 0 0 0 1px rgb(155 156 156 / 0.28), 0 1px 1px rgb(40 28 18 / 0.05), 0 4px 12px rgb(40 28 18 / 0.07);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #555556;
  font: 500 13px/1 "DM Sans", system-ui, sans-serif;
}
.stp-bar[data-theme="dark"] {
  background: rgb(249 250 250 / 0.1);
  box-shadow: 0 0 0 1px rgb(249 250 250 / 0.14), 0 4px 12px rgb(6 7 7 / 0.2);
  color: #c4c4c5;
}
.stp-group { display: flex; align-items: center; gap: 6px; min-width: 0; }
.stp-group > span { margin-right: 4px; }
.stp-thumbs { display: flex; gap: 5px; overflow-x: auto; scrollbar-width: none; padding: 4px; margin: -4px; }
.stp-thumbs::-webkit-scrollbar { display: none; }
.stp-thumb {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: var(--sr);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sl) 22%, transparent);
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.stp-thumb .stp-face { width: 86%; height: 86%; }
.stp-thumb[aria-checked="true"] { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sl) 22%, transparent), 0 0 0 2px rgb(249 250 250 / 0.9), 0 0 0 4px var(--sl); }
.stp-thumb:active { transform: scale(0.92); }
.stp-thumb:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 3px; }
.stp-add {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1.5px dashed color-mix(in srgb, currentColor 55%, transparent);
  border-radius: 8px;
  background: none;
  color: inherit;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms ease;
}
.stp-add:hover { background: rgb(47 47 47 / 0.06); }
.stp-add:active { transform: scale(0.92); }
.stp-add:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 3px; }
.stp-sep { flex: none; width: 1px; height: 18px; background: currentColor; opacity: 0.25; }
.stp-clear {
  flex: none;
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: rgb(47 47 47 / 0.07);
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms ease;
}
.stp-bar[data-theme="dark"] .stp-clear { background: rgb(253 254 255 / 0.1); }
.stp-clear:hover { background: rgb(47 47 47 / 0.12); }
.stp-clear:active { transform: scale(0.95); }
.stp-clear:disabled { opacity: 0.45; cursor: default; }
.stp-clear:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .stp-dabber, .stp-dabber *, .stp-pad::after,
  .stp-top, .stp-pad, .stp-chip, .stp-dot, .stp-thumb { transition-duration: 1ms !important; transition-delay: 0ms !important; animation: none !important; }
}
`

export default function Stamp() {
  const theme = useTheme()
  const uid = useId().replace(/[^\w]/g, "")
  const [arts, setArts] = useState<Art[]>(BUILT_IN)
  const [artId, setArtId] = useState(BUILT_IN[5].id)
  const art = arts.find((a) => a.id === artId) ?? arts[0]
  /** The pad's colour: a palette key, or a colour of the visitor's own. */
  const [padKey, setPadKey] = useState<string>("base")
  const [custom, setCustom] = useState<string | null>(null)
  const padInk = padKey === "custom" && custom ? custom : colorOf(PALETTE.find((s) => s.key === padKey) ?? PALETTE[0], theme)
  /** The ink on the stamp: the colour it was last dabbed in (null: the pad's, until first dabbed) and how much is left. */
  const [stampColor, setStampColor] = useState<string | null>(null)
  const [level, setLevel] = useState(1)
  const ink = stampColor ?? padInk
  const [count, setCount] = useState(0)
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const [press, setPress] = useState(0)
  const [soaking, setSoaking] = useState(false)
  const soakRef = useRef<{ raf: number; last: number } | null>(null)
  const [near, setNear] = useState(false)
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
  const pressRef = useRef<{ x: number; y: number; t0: number; r: number; seed: number; raf: number } | null>(null)
  const closeT = useRef(0)

  /** The print's side in device px, for the sheet's current size. */
  const printPx = () => Math.round(printCss(size.current.w) * size.current.dpr)
  const artById = (id: string) => artsRef.current.find((a) => a.id === id) ?? artsRef.current[0]

  /** Draws one print onto `g`: turned into place, then bitten by the ink's grain where it lands. */
  const drawOne = (g: CanvasRenderingContext2D, pr: Print, m: HTMLCanvasElement) => {
    const { w, h, dpr } = size.current
    drawPrint(g, pr, m, w, h, dpr)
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

  // Size the canvases to the sheet, in device px, and lay the grain on it.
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
      el.style.setProperty("--hand", `${printCss(w) * (181.7 / 145.885)}px`)
      wrapRef.current?.style.setProperty("--hand", `${printCss(w) * (181.7 / 145.885)}px`)
      void redraw()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Warm the picked art's mask so the first print is instant.
  useEffect(() => {
    if (size.current.w) void mask(art, printPx())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art])

  const moveHand = (x: number, y: number, p = 0) => {
    const el = handRef.current
    if (!el) return
    const w = el.offsetWidth
    // The face's centre is on the pointer: the top block is square, its face centred in it, and it sinks by the press.
    el.style.transform = `translate(${x - w / 2}px, ${y - w / 2 - p * 0.11 * w}px)`
  }

  const local = (e: { clientX: number; clientY: number }) => {
    const r = surfaceRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const printAt = (s: { x: number; y: number; r: number; seed: number }, p: number): Print => {
    const { w, h } = size.current
    return { art: art.id, ink, x: s.x / w, y: s.y / h, r: s.r, p, level, seed: s.seed }
  }

  /** The print under the stamp while it is held: redrawn as the pressure builds. */
  const live = async (pr: Print) => {
    const cv = liveRef.current
    if (!cv) return
    const m = await mask(art, printPx())
    const g = cv.getContext("2d")!
    g.clearRect(0, 0, cv.width, cv.height)
    drawOne(g, pr, m)
  }

  const pressure = (t0: number) => Math.min(1, 0.22 + (0.78 * (performance.now() - t0)) / FULL_MS)

  const begin = (x: number, y: number) => {
    unlockStampAudio()
    setOpen(false)
    const state = { x, y, t0: performance.now(), r: (Math.random() - 0.5) * 28, seed: Math.random(), raf: 0 }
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
      // Redraw the live print only when the pressure has moved enough to show.
      if (p - last > 0.06 || (p === 1 && last !== 1)) {
        last = p
        void live(printAt(s, p))
      }
      if (p < 1) s.raf = requestAnimationFrame(step)
    }
    step()
  }

  const end = () => {
    const s = pressRef.current
    if (!s) return
    cancelAnimationFrame(s.raf)
    pressRef.current = null
    const pr = printAt(s, pressure(s.t0))
    setDown(false)
    setPress(0)
    handRef.current?.style.setProperty("--rot", "0deg")
    moveHand(s.x, s.y, 0)
    setLevel((l) => Math.max(INK_MIN, l - INK_USE))
    prints.current.push(pr)
    if (prints.current.length > MAX_PRINTS) {
      prints.current.shift()
      void redraw()
    } else {
      void mask(art, printPx()).then((m) => {
        const g = canvasRef.current?.getContext("2d")
        if (g) drawOne(g, pr, m)
        const lc = liveRef.current
        lc?.getContext("2d")?.clearRect(0, 0, lc.width, lc.height)
      })
    }
    setCount(prints.current.length)
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || clearing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y } = local(e)
    setHover(true)
    moveHand(x, y)
    begin(x, y)
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pressRef.current) return
    const { x, y } = local(e)
    moveHand(x, y)
  }
  const onLeave = () => {
    if (!pressRef.current) setHover(false)
  }

  // Keyboard: Enter or Space stamps somewhere on the sheet, held for pressure like a press.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if ((e.key !== "Enter" && e.key !== " ") || e.repeat || pressRef.current) return
    e.preventDefault()
    const { w, h } = size.current
    const x = w * (0.15 + Math.random() * 0.7)
    const y = h * (0.18 + Math.random() * 0.64)
    setHover(true)
    moveHand(x, y)
    begin(x, y)
  }
  const onKeyUp = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") end()
  }

  /**
   * The stamp on the pad: pressing puts it down in the ink at once, and it soaks up more the longer it is held (SOAK_MS from dry to
   * full). Another colour first replaces what was on it, so it starts from nearly dry.
   */
  const soakStart = () => {
    if (soakRef.current) return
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

  const pickArt = (id: string) => {
    unlockStampAudio()
    setArtId(id)
    tick()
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
      setArtId(id)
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
  const dry = level <= 0.25
  const chips = [...PALETTE.map((s) => ({ key: s.key, label: nameOf(s, theme), color: colorOf(s, theme) })), { key: "add", label: "Your own colour", color: custom ?? "" }]

  return (
    <>
      <style>{CSS}</style>
      <div className="stp-bg" aria-hidden />
      <div
        ref={surfaceRef}
        className="stp-surface"
        data-theme={theme}
        role="application"
        tabIndex={0}
        aria-label={`Stamping area. Click to stamp the ${art.name} stamp; hold longer for a darker print. Enter also stamps.`}
        onPointerEnter={(e) => {
          setHover(true)
          const { x, y } = local(e)
          moveHand(x, y)
        }}
        onPointerLeave={onLeave}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={end}
      >
        <canvas ref={canvasRef} data-clearing={clearing || undefined} aria-hidden />
        <canvas ref={liveRef} aria-hidden />
        <p className="stp-hint" style={{ opacity: !count || dry ? 1 : 0 }} aria-live="polite">
          {!count ? "Click to stamp · hold for a darker print" : dry ? "Running dry: hold the stamp on the inkpad" : ""}
        </p>
        <div ref={handRef} className="stp-hand" data-on={hover || down || undefined} data-down={down || undefined} aria-hidden>
          <StampBody art={art} uid={`${uid}h`} press={press} ink={ink} level={level} />
        </div>
      </div>
      <div ref={wrapRef} className="stp-wrap" data-theme={theme}>
        <div className="stp-stage">
          <div className="stp-inkpad" style={{ ["--ink" as string]: padInk } as CSSProperties}>
            <button
              type="button"
              className="stp-pad"
              aria-label={`Inkpad, ${padName}. Hold the stamp on it to ink it; hold longer for more ink`}
              title="Hold to ink the stamp"
              data-soak={soaking || undefined}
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
              onPointerEnter={(e) => e.pointerType === "mouse" && setNear(true)}
              onPointerLeave={() => setNear(false)}
            />
            <div className="stp-dabber" data-near={near || undefined} data-soak={soaking || undefined} aria-hidden>
              <StampBody art={art} uid={`${uid}d`} ink={ink} level={level} />
            </div>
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
            <span className="stp-pad-tip" aria-hidden>
              {dry ? "Hold here for ink" : ""}
            </span>
          </div>

        </div>

      </div>
      <div className="stp-bar" data-theme={theme}>
        <div className="stp-group">
          <span aria-hidden>Stamp</span>
          <div className="stp-thumbs" role="radiogroup" aria-label="Stamp art">
            {arts.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                className="stp-thumb"
                aria-checked={art.id === a.id}
                aria-label={a.name}
                title={a.name}
                onClick={() => pickArt(a.id)}
              >
                <Face art={a} uid={`${uid}b`} className="stp-face" />
              </button>
            ))}
          </div>
          <button type="button" className="stp-add" aria-label="Add your own artwork" title="Add your own artwork" onClick={() => fileRef.current?.click()}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onUpload} />
        </div>
        <span className="stp-sep" aria-hidden />
        <button type="button" className="stp-clear" onClick={clear} disabled={!count || clearing}>
          Clear
        </button>
      </div>
    </>
  )
}
