import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react"

/**
 * The file folder from the first Scattered desk, as a Playground piece (Figma 123:16451, "file_dark"; Dvija, 19 Dec).
 *
 * Figma wires the variants with prototype interactions, and this follows them:
 *   state1 (tilted) --hover--> state3 (open, six sheets in the pocket; Dvija, 19 Dec: hover opens it, leaving shuts it again)
 *   a sheet --click--> state4 (it lifts out above the folder) --> state5 (it lands in front) --> state6 (the folder shuts behind it)
 * Added on Dvija's answers: hovering a sheet in the open folder raises it a little and any sheet can be pulled; the sheets carry
 * made-up project names; a cross puts the pulled sheet back. Later the same day: no outlines on the sheets or covers, each sheet
 * in its own colour with a dot that darkens while the sheet is active, and one bar to recolour the folder, the paper and the background.
 *
 * Every part is one element moved between poses, so a change of mind mid-move retargets from where it is. Coordinates are the
 * open state's Figma frame (837 x 527); the closed poses are mapped into it. The front panel's open shape (short, flared at the
 * top) is its closed shape folded towards you about its bottom edge, so it is one path in perspective, not two drawings.
 */

const W = 837
const FOLDER_H = 527
/** Room above the folder for the sheet lifted out of it (state4 is 289 taller than the folder). */
const HEAD = 290
const STAGE_H = FOLDER_H + HEAD
/** Where the folder sits in the stage: centred while you look at it, low while a sheet is lifted out above it. */
const FOLDER_Y = { mid: HEAD / 2, low: HEAD }

/** The back and the closed front: the folder body, 772 x 527 at x 31.5 (Figma's Union, inset 3.76% / 4.05%). */
const BODY = { x: 31.5, w: 772, h: FOLDER_H }
/** The closed art is drawn 747 wide; scale its sheet positions up to the body. */
const K = BODY.w / 747.3

/** The sheet, at its pulled size (state4-6: 808 x 502). Smaller poses are this scaled down. */
const SHEET = { w: 808, h: 502 }

type Pose = { x: number; y: number; r: number; s: number; clip: number }

/** state1/2: the six sheets behind the shut cover, 692 x 480, two of them askew so their edges show past the top. */
const CLOSED: Pose[] = [
  { x: 27, y: 26.2, r: 0 },
  { x: 26.8, y: 26.2, r: 0 },
  { x: 14.9, y: 20.3, r: 0 },
  { x: 32.2, y: 15.5, r: 0 },
  { x: 46.3, y: 0.3, r: 4.4 },
  { x: 49.4, y: 48.4, r: -3.6 },
].map((p) => ({
  x: BODY.x + p.x * K,
  y: p.y * K,
  r: p.r,
  s: (692 * K) / SHEET.w,
  clip: 0,
}))

/** state3: the sheets stepped down the pocket, each a little wider than the one behind it. Their feet stay hidden in the pocket. */
const POCKET_FOOT = 330
const OPEN: Pose[] = [
  { x: 55.1, y: 25.9, w: 724.1 },
  { x: 47.6, y: 65.6, w: 739.2 },
  { x: 41.3, y: 100.2, w: 751.9 },
  { x: 33.2, y: 134.8, w: 768.2 },
  { x: 22.8, y: 169.3, w: 789 },
  { x: 12.6, y: 204, w: 808.3 },
].map((p) => {
  const s = p.w / SHEET.w
  return {
    x: p.x,
    y: p.y,
    r: 0,
    s,
    clip: Math.max(0, SHEET.h - (POCKET_FOOT - p.y) / s),
  }
})
/** state4: lifted clear of the front panel. state5/6: resting in front of the folder. */
const PULLED: Pose = { x: 12.6, y: -280, r: 0, s: 1, clip: 0 }
const LANDED: Pose = { x: 12.6, y: 12, r: 0, s: 1, clip: 0 }
/** A hovered sheet rises this far out of the pocket. */
const PEEK = 34

/** The front panel folded open: about its bottom edge, towards you, so its top edge comes down to y 237 and flares to 832 wide. */
const FRONT_OPEN = "perspective(6260px) rotateX(-59.3deg)"
const REST_TILT = -5

/** Made-up projects for the demo (Dvija, 19 Dec), back to front. */
const DOCS = [
  { name: "Moodboard 02", kind: "Visual research", date: "Mar 2026" },
  { name: "Roadmap Q3", kind: "Planning", date: "Jun 2026" },
  { name: "Brand refresh", kind: "Identity", date: "Aug 2026" },
  { name: "Field notes", kind: "User research", date: "Sep 2026" },
  { name: "Pitch deck", kind: "Story", date: "Oct 2026" },
  { name: "Onboarding v4", kind: "Product design", date: "Nov 2026" },
]

/** The three swatch groups (Dvija, 19 Dec). `ring` outlines a swatch so a light one still shows on the bar. */
type Swatch = { key: string; label: string; color: string; ring: string }
const FOLDERS: Swatch[] = [
  { key: "blue", label: "Blue folder", color: "#65b4ff", ring: "#3f8fd8" },
  { key: "lilac", label: "Lilac folder", color: "#b9a2f5", ring: "#8a6fd6" },
  { key: "mint", label: "Mint folder", color: "#7fd3bd", ring: "#4ea78f" },
]
/**
 * Paper (Dvija, 19 Dec): plain white, yellow or grey, every sheet the same, each outlined in a dull, slightly darker line of its own
 * colour so the sheets read apart.
 */
const PAPERS: (Swatch & { edge: string })[] = [
  {
    key: "white",
    label: "White paper",
    color: "#f8f7f4",
    edge: "#dcdad3",
    ring: "#b4b3ae",
  },
  {
    key: "yellow",
    label: "Yellow paper",
    color: "#f2e8c8",
    edge: "#d8cba3",
    ring: "#b0a27a",
  },
  {
    key: "grey",
    label: "Grey paper",
    color: "#e5e6e8",
    edge: "#c9cacd",
    ring: "#9c9da0",
  },
]
const BACKDROPS: Swatch[] = [
  // The card's own colour, so the box is light in the light theme and dark in the dark one (Dvija, 19 Dec).
  { key: "grey", label: "Card background", color: "var(--paper)", ring: "#acadad" },
  {
    key: "yellow",
    label: "Banana background",
    color: "#fdf6d6",
    ring: "#c9b25c",
  },
  { key: "ink", label: "Ink background", color: "#121313", ring: "#797a7a" },
]

/**
 * rest/open/out are places to stay; pull and land are steps of Figma's after-delay chain; lift is the same chain run back
 * (the sheet rises over the front panel before it drops into the pocket, so it never passes through it).
 */
type Phase = "rest" | "open" | "pull" | "land" | "out" | "full" | "shrink" | "lift"
const STEP_MS = 320

const BACK_PATH =
  "M732.146 1.38845C740.514 1.392 747.294 8.17829 747.29 16.5459L747.064 518.287C747.06 526.654 740.274 533.434 731.907 533.43L15.1444 533.125C6.77679 533.122 -0.00352948 526.336 0.000240278 517.968L0.226283 16.2278C0.230053 7.86045 7.01604 1.08042 15.3834 1.08398L732.146 1.38845Z"
const FRONT_PATH =
  "M732.155 0.224189C740.522 0.228242 747.302 7.01439 747.298 15.3817L747.071 517.123C747.068 525.49 740.282 532.27 731.914 532.266L15.1514 531.962C6.78379 531.958 0.00347105 525.172 0.00724386 516.804L0.21552 54.8742C0.219291 46.5113 6.99834 39.7331 15.3612 39.7304L239.65 39.6571C245.403 39.6543 250.657 36.4873 253.214 31.4821L265.077 8.26206C267.668 3.1916 272.882 0.00170174 278.576 0.00446006L732.155 0.224189Z"

/** A cover, flat in the folder's colour, no outline (Dvija, 19 Dec). */
function Panel({ d }: { d: string }) {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 747.3 533.4"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d={d} fill="currentColor" />
    </svg>
  )
}

const CSS = `
/* The folder with its colour bar under it (Dvija, 19 Dec), the folder as big as fits: the card's width, and a height that keeps the
   page from scrolling (the card's padding and the bar take about 200px of the window's height). */
.fd-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
  width: 100%;
}
.fd-root {
  position: relative;
  flex: none;
  width: min(560px, 100%, (100svh - 200px) * ${W} / ${STAGE_H});
  aspect-ratio: ${W} / ${STAGE_H};
  container-type: inline-size;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.fd-stage {
  position: absolute;
  left: 0;
  top: 0;
  width: ${W}px;
  height: ${STAGE_H}px;
  transform-origin: 0 0;
  transform: scale(var(--fs, 1));
}
.fd-folder {
  position: absolute;
  left: 0;
  width: ${W}px;
  height: ${FOLDER_H}px;
  color: var(--fd-ink);
  transform-origin: ${BODY.x + BODY.w / 2}px ${FOLDER_H / 2}px;
  transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1), top 420ms cubic-bezier(0.22, 1, 0.36, 1), color 360ms ease;
}
.fd-hit {
  position: absolute;
  left: ${BODY.x}px;
  top: 0;
  width: ${BODY.w}px;
  height: ${FOLDER_H}px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  z-index: 30;
  border-radius: 16px;
}
.fd-hit:focus-visible { outline: 3px solid #2f7cf6; outline-offset: 6px; }
.fd-back, .fd-front {
  position: absolute;
  left: ${BODY.x}px;
  top: 0;
  width: ${BODY.w}px;
  height: ${BODY.h}px;
}
.fd-back { z-index: 1; }
.fd-front {
  z-index: 10;
  transform-origin: 50% 100%;
  transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
  filter: drop-shadow(0 -1px 2px rgb(40 28 18 / 0.06));
}
.fd-front[data-open] { transform: ${FRONT_OPEN}; cursor: pointer; }
.fd-sheet {
  position: absolute;
  left: 0;
  top: 0;
  width: ${SHEET.w}px;
  height: ${SHEET.h}px;
  padding: 0;
  border: 1.5px solid var(--pe);
  border-radius: 10px;
  background: var(--pp);
  color: #2f2f2f;
  text-align: left;
  font: inherit;
  transform-origin: 0 0;
  transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1), clip-path 340ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 340ms ease, background-color 360ms ease, border-color 360ms ease;
  cursor: default;
}
.fd-sheet[data-live] { cursor: pointer; }
.fd-sheet[data-gone] { visibility: hidden; }
.fd-sheet[data-up] { box-shadow: 0 1px 3px rgb(40 28 18 / 0.06), 0 12px 28px rgb(40 28 18 / 0.09); }
.fd-sheet:focus-visible { outline: 3px solid #2f7cf6; outline-offset: 2px; }
.fd-tab {
  position: absolute;
  left: 22px;
  top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  font: 500 17px/1.2 "DM Sans", system-ui, sans-serif;
  letter-spacing: -0.01em;
  white-space: nowrap;
}
/* The dot: light grey at rest, the ink colour while its sheet is active (hovered, focused or pulled out). */
.fd-dot { width: 10px; height: 10px; border-radius: 999px; background: rgb(47 47 47 / 0.2); transition: background-color 200ms ease; }
.fd-sheet[data-active] .fd-dot { background: #2f2f2f; }
.fd-doc {
  position: absolute;
  inset: 52px 34px 34px;
  display: grid;
  grid-template-columns: 1fr 230px;
  grid-template-rows: auto auto 1fr;
  column-gap: 34px;
  opacity: 0;
  transition: opacity 240ms ease;
  font-family: "DM Sans", system-ui, sans-serif;
}
.fd-sheet[data-read] .fd-doc { opacity: 1; transition-delay: 120ms; }
.fd-doc h3 { grid-column: 1; margin: 0; font: 500 46px/1.05 "DM Sans", system-ui, sans-serif; letter-spacing: -0.025em; }
.fd-meta { grid-column: 1; margin: 12px 0 0; font: 400 18px/1.3 "DM Sans", system-ui, sans-serif; color: #79797a; }
.fd-lines { grid-column: 1; align-self: end; display: grid; gap: 14px; }
.fd-lines i { display: block; height: 12px; border-radius: 6px; background: rgb(47 47 47 / 0.09); }
.fd-art { grid-column: 2; grid-row: 1 / 4; border-radius: 12px; background: color-mix(in srgb, var(--pp) 90%, #2f2f2f); }
/* The pulled sheet, grown to fill the box (Dvija, 19 Dec): drawn in page px over the card, from the sheet's own place to the card's
   inside; the cross on it puts it back. */
.fd-full {
  position: absolute;
  z-index: 50;
  box-sizing: border-box;
  border: 1.5px solid var(--pe);
  border-radius: 14px;
  background: var(--pp);
  color: #2f2f2f;
  box-shadow: 0 1px 3px rgb(40 28 18 / 0.06), 0 16px 36px rgb(40 28 18 / 0.1);
  overflow: hidden;
}
.fd-full[data-move] {
  transition: left 440ms cubic-bezier(0.22, 1, 0.36, 1), top 440ms cubic-bezier(0.22, 1, 0.36, 1), width 440ms cubic-bezier(0.22, 1, 0.36, 1),
    height 440ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 440ms ease;
}
.fd-full .fd-tab { left: 28px; top: 22px; font-size: 16px; }
.fd-full .fd-dot { background: #2f2f2f; }
/* Grown, the sheet reads as one column (Dvija, 19 Dec): the title, its line, the picture across the width, then the text. */
.fd-full .fd-doc {
  inset: 84px clamp(24px, 7cqw, 56px) clamp(24px, 7cqw, 56px);
  display: flex;
  flex-direction: column;
  transition: opacity 220ms ease;
}
.fd-full[data-open] .fd-doc { opacity: 1; transition-delay: 220ms; }
.fd-full .fd-doc h3 { font-size: clamp(30px, 6cqw, 56px); }
.fd-full .fd-meta { margin-top: 10px; font-size: 18px; }
.fd-full .fd-art { order: 3; flex: 1 1 auto; min-height: 120px; margin-top: 32px; }
.fd-full .fd-lines { order: 4; flex: none; align-self: flex-start; width: 100%; max-width: 560px; margin-top: 32px; }
.fd-full .fd-lines i { height: 14px; }
/* The cross: a flat button in the paper's ink, no glass (Dvija, 19 Dec), level with the tab. */
.fd-x {
  position: absolute;
  top: 16px;
  right: 16px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: rgb(47 47 47 / 0.08);
  color: #2f2f2f;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms ease;
}
.fd-x:hover { background: rgb(47 47 47 / 0.14); }
.fd-x:active { transform: scale(0.94); }
.fd-x:focus-visible { outline: 2px solid #2f2f2f; outline-offset: 2px; }
.fd-bg {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  transition: background-color 360ms ease;
}
/* One glass bar under the folder: Folder, Paper and Background, each a word and three swatches. */
.fd-bar {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  gap: 18px;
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
.fd-bar[data-bg="ink"],
:root[data-desk-theme="dark"] .fd-bar[data-bg="grey"] {
  background: rgb(249 250 250 / 0.1);
  box-shadow: 0 0 0 1px rgb(249 250 250 / 0.14), 0 4px 12px rgb(6 7 7 / 0.2);
  color: #c4c4c5;
}
.fd-group { display: flex; align-items: center; gap: 6px; }
.fd-group > span { margin-right: 4px; }
.fd-pill {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--sw);
  box-shadow: inset 0 0 0 1px var(--ring);
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.fd-pill[aria-checked="true"] { box-shadow: inset 0 0 0 1px var(--ring), 0 0 0 2px rgb(249 250 250 / 0.9), 0 0 0 4px var(--ring); }
.fd-pill:active { transform: scale(0.92); }
.fd-pill:focus-visible { outline: 2px solid #2f7cf6; outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) {
  .fd-folder, .fd-front, .fd-sheet, .fd-dot, .fd-doc, .fd-bg, .fd-pill, .fd-full[data-move] { transition-duration: 1ms !important; }
}
`

const poseCss = (p: Pose, lift = 0): CSSProperties => ({
  transform: `translate(${p.x}px, ${p.y - lift}px) rotate(${p.r}deg) scale(${p.s})`,
  clipPath: `inset(-40px -40px ${p.clip - lift / p.s}px -40px round 10px)`,
})

export default function Folder() {
  const rootRef = useRef<HTMLDivElement>(null)
  const bgRef = useRef<HTMLDivElement>(null)
  const sheetRefs = useRef<(HTMLButtonElement | null)[]>([])
  /** The grown sheet's box in the card, and whether it is moving (no transition on its first frame). */
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const [moving, setMoving] = useState(false)
  const [phase, setPhase] = useState<Phase>("rest")
  const [picked, setPicked] = useState<number | null>(null)
  const [hoverFolder, setHoverFolder] = useState(false)
  const [hoverSheet, setHoverSheet] = useState<number | null>(null)
  const [folder, setFolder] = useState(FOLDERS[0].key)
  const [paper, setPaper] = useState(PAPERS[0].key)
  const [bg, setBg] = useState(BACKDROPS[0].key)
  const ink = FOLDERS.find((c) => c.key === folder) ?? FOLDERS[0]
  const sheet = PAPERS.find((c) => c.key === paper) ?? PAPERS[0]
  const back = BACKDROPS.find((c) => c.key === bg) ?? BACKDROPS[0]

  // The stage is drawn in Figma px; scale it to the box.
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const fit = () => el.style.setProperty("--fs", String(el.clientWidth / W))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Figma's after-delay steps: pull -> land -> out going forward; land -> lift -> open going back.
  const [returning, setReturning] = useState(false)
  useEffect(() => {
    const next: Phase | null =
      phase === "pull"
        ? "land"
        : phase === "land"
          ? returning
            ? "lift"
            : "out"
          : phase === "out"
            ? "full"
            : phase === "lift"
              ? "open"
              : null
    if (!next) return
    const t = window.setTimeout(() => setPhase(next), STEP_MS)
    return () => window.clearTimeout(t)
  }, [phase, returning])
  // Back in the pocket: forget which sheet was out once it has dropped in.
  useEffect(() => {
    if (phase !== "open") return
    setReturning(false)
    const t = window.setTimeout(() => setPicked(null), 380)
    return () => window.clearTimeout(t)
  }, [phase])

  // The pulled sheet's place, in the card's px.
  const sheetBox = () => {
    const el = picked === null ? null : sheetRefs.current[picked]
    const card = bgRef.current
    if (!el || !card) return null
    const r = el.getBoundingClientRect()
    const c = card.getBoundingClientRect()
    return { left: r.left - c.left, top: r.top - c.top, width: r.width, height: r.height }
  }
  // Grow: start on the sheet, then, a frame later, move to the card's inside.
  useLayoutEffect(() => {
    if (phase !== "full") return
    const from = sheetBox()
    const card = bgRef.current
    if (!from || !card) return
    setMoving(false)
    setBox(from)
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const inset = 24
        setMoving(true)
        setBox({ left: inset, top: inset, width: card.clientWidth - 2 * inset, height: card.clientHeight - 2 * inset })
      }),
    )
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  // Shrink back onto the sheet, then hand over to the put-back chain.
  useEffect(() => {
    if (phase !== "shrink") return
    const to = sheetBox()
    if (to) setBox(to)
    const t = window.setTimeout(() => {
      setBox(null)
      setReturning(true)
      setPhase("land")
    }, 460)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  // Esc closes the grown sheet, as the cross does.
  useEffect(() => {
    if (phase !== "full") return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      setPhase("shrink")
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [phase])

  const shut = phase === "rest" || phase === "out" || phase === "full" || phase === "shrink"
  const frontOpen =
    phase === "open" || phase === "pull" || phase === "land" || phase === "lift"
  const folderY =
    phase === "pull" || phase === "lift" ? FOLDER_Y.low : FOLDER_Y.mid
  const tilt = phase === "rest" && !hoverFolder ? REST_TILT : 0

  // Hover opens the folder and leaving shuts it (Dvija, 19 Dec). A short grace before shutting, so the pointer can cross the gap
  // while the panel changes shape. Touch and the keyboard still open it with a tap or Enter (the hit button below).
  // The same rule shuts it when a put-back sheet has dropped in and the pointer is already elsewhere.
  const mouse = useRef(false)
  const enterFolder = (e: ReactPointerEvent) => {
    mouse.current = e.pointerType === "mouse"
    setHoverFolder(true)
    if (mouse.current && phase === "rest") setPhase("open")
  }
  const leaveFolder = (e: ReactPointerEvent) => {
    mouse.current = e.pointerType === "mouse"
    setHoverFolder(false)
    setHoverSheet(null)
  }
  useEffect(() => {
    if (phase !== "open" || hoverFolder || !mouse.current) return
    const t = window.setTimeout(() => setPhase("rest"), 260)
    return () => window.clearTimeout(t)
  }, [phase, hoverFolder])

  const pull = (i: number) => {
    if (phase !== "open") return
    setPicked(i)
    setHoverSheet(null)
    setPhase("pull")
  }

  const sheetPose = (i: number): { pose: Pose; lift: number; z: number } => {
    const base = 2 + i
    if (i === picked) {
      if (phase === "pull") return { pose: PULLED, lift: 0, z: base }
      if (phase === "lift") return { pose: PULLED, lift: 0, z: 20 }
      if (phase === "land" || phase === "out" || phase === "full" || phase === "shrink")
        return { pose: LANDED, lift: 0, z: 20 }
    }
    if (shut) return { pose: CLOSED[i], lift: 0, z: base }
    return {
      pose: OPEN[i],
      lift: phase === "open" && hoverSheet === i ? PEEK : 0,
      z: base,
    }
  }

  return (
    <>
      <style>{CSS}</style>
      <div
        ref={bgRef}
        className="fd-bg"
        aria-hidden
        style={{ backgroundColor: back.color }}
      />
      <div className="fd-wrap">
        <div
          ref={rootRef}
          className="fd-root"
          style={{ ["--fd-ink" as string]: ink.color }}
        >
          <div className="fd-stage">
            <div
              className="fd-folder"
              style={{ top: folderY, transform: `rotate(${tilt}deg)` }}
              onPointerEnter={enterFolder}
              onPointerLeave={leaveFolder}
            >
              <div className="fd-back">
                <Panel d={BACK_PATH} />
              </div>
              {DOCS.map((doc, i) => {
                const { pose, lift, z } = sheetPose(i)
                const live = phase === "open"
                const up = i === picked && phase !== "open"
                const active = up || (live && hoverSheet === i)
                return (
                  <button
                    key={doc.name}
                    type="button"
                    className="fd-sheet"
                    data-live={live || undefined}
                    ref={(el) => {
                      sheetRefs.current[i] = el
                    }}
                    data-up={up || undefined}
                    data-gone={(i === picked && (phase === "full" || phase === "shrink")) || undefined}
                    data-active={active || undefined}
                    data-read={
                      (up && (phase === "land" || phase === "out")) || undefined
                    }
                    tabIndex={live ? 0 : -1}
                    aria-label={`Pull out ${doc.name}`}
                    style={{
                      ...poseCss(pose, lift),
                      zIndex: z,
                      ["--pp" as string]: sheet.color,
                      ["--pe" as string]: sheet.edge,
                    }}
                    onPointerEnter={() => live && setHoverSheet(i)}
                    onPointerLeave={() =>
                      setHoverSheet((h) => (h === i ? null : h))
                    }
                    onFocus={() => live && setHoverSheet(i)}
                    onBlur={() => setHoverSheet((h) => (h === i ? null : h))}
                    onClick={() => pull(i)}
                  >
                    <span className="fd-tab">
                      <span className="fd-dot" />
                      {doc.name}
                    </span>
                    <span className="fd-doc" aria-hidden>
                      <h3>{doc.name}</h3>
                      <p className="fd-meta">
                        {doc.kind} · {doc.date}
                      </p>
                      <span className="fd-lines">
                        <i style={{ width: "92%" }} />
                        <i style={{ width: "100%" }} />
                        <i style={{ width: "84%" }} />
                        <i style={{ width: "96%" }} />
                        <i style={{ width: "58%" }} />
                      </span>
                      <span className="fd-art" />
                    </span>
                  </button>
                )
              })}
              <div
                className="fd-front"
                data-open={frontOpen || undefined}
                onClick={() => phase === "open" && setPhase("rest")}
                title={phase === "open" ? "Close the folder" : undefined}
              >
                <Panel d={FRONT_PATH} />
              </div>
              {phase === "rest" ? (
                <button
                  type="button"
                  className="fd-hit"
                  aria-label="Open the folder"
                  onClick={() => setPhase("open")}
                />
              ) : null}
            </div>
          </div>
        </div>
        <div className="fd-bar" data-bg={bg}>
          <SwatchGroup
            word="Folder"
            list={FOLDERS}
            value={folder}
            onPick={setFolder}
          />
          <SwatchGroup
            word="Paper"
            list={PAPERS}
            value={paper}
            onPick={setPaper}
          />
          <SwatchGroup
            word="Background"
            list={BACKDROPS}
            value={bg}
            onPick={setBg}
          />
        </div>
      </div>
      {box && picked !== null ? (
        <div
          className="fd-full"
          role="dialog"
          aria-label={DOCS[picked].name}
          data-move={moving || undefined}
          data-open={(phase === "full" && moving) || undefined}
          style={{ ...box, ["--pp" as string]: sheet.color, ["--pe" as string]: sheet.edge, containerType: "inline-size" }}
        >
          <span className="fd-tab">
            <span className="fd-dot" />
            {DOCS[picked].name}
          </span>
          <span className="fd-doc">
            <h3>{DOCS[picked].name}</h3>
            <p className="fd-meta">
              {DOCS[picked].kind} · {DOCS[picked].date}
            </p>
            <span className="fd-lines">
              <i style={{ width: "92%" }} />
              <i style={{ width: "100%" }} />
              <i style={{ width: "84%" }} />
              <i style={{ width: "96%" }} />
              <i style={{ width: "58%" }} />
            </span>
            <span className="fd-art" />
          </span>
          {phase === "full" ? (
            <button type="button" className="fd-x" aria-label="Put the sheet back" title="Put the sheet back" onClick={() => setPhase("shrink")}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                <path d="m2 2 10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

function SwatchGroup({
  word,
  list,
  value,
  onPick,
}: {
  word: string
  list: Swatch[]
  value: string
  onPick: (key: string) => void
}) {
  return (
    <div className="fd-group" role="radiogroup" aria-label={`${word} colour`}>
      <span aria-hidden>{word}</span>
      {list.map((c) => (
        <button
          key={c.key}
          type="button"
          role="radio"
          className="fd-pill"
          aria-checked={value === c.key}
          aria-label={c.label}
          title={c.label}
          style={{ ["--sw" as string]: c.color, ["--ring" as string]: c.ring }}
          onClick={() => onPick(c.key)}
        />
      ))}
    </div>
  )
}
