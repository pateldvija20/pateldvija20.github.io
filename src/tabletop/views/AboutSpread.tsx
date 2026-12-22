import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import { startBackClose } from "../scene/backClose.ts";
import { BOOK_BOARD, BOOK_POSE, BOOK_SIZE, SPREAD_PAGE, spreadDesk } from "../bookPose.ts"
import { DP_PER_UNIT, spreadRect } from "../deskSpace.ts"
import type { ViewProps } from "../views.ts"
import type { DeskAction } from "../deskState.ts"
import { ABOUT_LINK_PATH, ABOUT_X_URL } from "./aboutCopy.ts"
import { ABOUT_FIG, ABOUT_FONT, ABOUT_PAGE_SRC, ABOUT_POLAROID, ABOUT_TEXT, aboutPieces, layoutAboutText, type AbPiece } from "./aboutPage.ts"
import PhoneSheet from "./PhoneSheet.tsx"
import { useNarrow } from "./useNarrow.ts"
import "./aboutSpread.css"
import Crease from "./Crease.tsx"
import { useViewReady } from "../viewReady.ts"
import { LETTER_IN_BOOK } from "../letter/placement.ts"
import Envelope, { ENV_ASPECT } from "../letter/Envelope.tsx"
import { letterHand } from "../letter/letterHand.ts"
import "../letter/letter.css"

/**
 * The About book, open (Dvija, 16 Dec): on the left, the Figma "about thumbnail" (287:47732) as Figma renders it (orange refraction pattern, the
 * polaroid); on the right, the paragraph on the page white (287:47734). Both pages are in Figma px, scaled to cover a page, as the
 * Writing book. Line breaks come from aboutPage.ts, the same ones the 3D pages draw. Below 700 px: the picture over the paragraph.
 */

const BLEED_X = (BOOK_SIZE.w - BOOK_BOARD / 2 - SPREAD_PAGE.w) * DP_PER_UNIT
const BLEED_Y = ((1.136 - SPREAD_PAGE.h) / 2) * DP_PER_UNIT

let measure: CanvasRenderingContext2D | null = null
const ctx = () => (measure ??= document.createElement("canvas").getContext("2d"))

type Go = (a: DeskAction) => void

/** The coffee chat link: a real /contact link, which opens the chat on the desk instead of loading a page. */
function chatLink(dispatch: Go) {
  return {
    href: ABOUT_LINK_PATH,
    onClick: (e: { preventDefault(): void }) => {
      e.preventDefault()
      dispatch({ type: "openChat" })
    },
  }
}

/** The X handle's link: opens the profile in a new tab (Dvija, 15 Dec). */
const xLink = { href: ABOUT_X_URL, target: "_blank", rel: "noreferrer" } as const

function Piece({ p, dispatch }: { p: AbPiece; dispatch: Go }) {
  if (p.kind === "emoji") return <span aria-hidden>{p.ch}</span>
  if (p.link === "x")
    return (
      <a className="ab-link" data-cursor-keep {...xLink}>
        {p.text}
      </a>
    )
  if (p.link)
    return (
      <a className="ab-link" data-cursor-keep {...chatLink(dispatch)}>
        {p.text}
      </a>
    )
  return <>{p.text}</>
}

function Art() {
  return (
    <div className="ab-art">
      <img className="ab-art-img" src={ABOUT_PAGE_SRC} alt="" draggable={false} />
      {/* The polaroid without the page's grain. */}
      <img
        className="ab-polaroid"
        src={ABOUT_POLAROID.src}
        alt="Dvija, in a polaroid"
        draggable={false}
        style={{ left: ABOUT_POLAROID.x, top: ABOUT_POLAROID.y, width: ABOUT_POLAROID.w, height: ABOUT_POLAROID.h }}
      />
    </div>
  )
}

/** The paragraph, its lines as aboutPage.ts breaks them (set again once DM Sans has loaded). */
function Text({ dispatch }: { dispatch: Go }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    void document.fonts?.load(ABOUT_FONT).then(() => live && setTick((n) => n + 1))
    return () => {
      live = false
    }
  }, [])
  const t = useMemo(() => {
    void tick
    const g = ctx()
    return g ? layoutAboutText(g) : null
  }, [tick])
  if (!t) return null
  return (
    <p className="ab-text" style={{ left: ABOUT_TEXT.x, top: t.top, width: ABOUT_TEXT.w }}>
      {t.lines.map((line, i) => (
        <span key={i} className="ab-line">
          {line.pieces.map((p, j) => (
            <Piece key={j} p={p} dispatch={dispatch} />
          ))}
        </span>
      ))}
    </p>
  )
}

/** One page: the Figma frame, scaled to cover the page (and its bleed) and centred, the overflow cropped. */
function Page({ side, w, h, children, onShut }: { side: "left" | "right"; w: number; h: number; children: ReactNode; onShut?: () => void }) {
  const bw = w + BLEED_X
  const bh = h + 2 * BLEED_Y
  const k = Math.max(bw / ABOUT_FIG.w, bh / ABOUT_FIG.h)
  const page: CSSProperties = { top: -BLEED_Y, width: bw, height: bh, ...(side === "left" ? { left: -BLEED_X } : null) }
  const fig: CSSProperties = {
    width: ABOUT_FIG.w,
    height: ABOUT_FIG.h,
    transform: `translate(${(bw - ABOUT_FIG.w * k) / 2}px, ${(bh - ABOUT_FIG.h * k) / 2}px) scale(${k})`,
  }
  return (
    <div
      className={`ab-page ab-${side}`}
      style={page}
      data-cursor-close={onShut ? "" : undefined}
      onClick={onShut ? (e) => !(e.target as Element).closest("a, button") && onShut() : undefined}
    >
      <div className="ab-fig" style={fig}>
        {children}
      </div>
    </div>
  )
}

/**
 * Placement "book" (Dvija, 21 Dec): the open letter's envelope lies on the About spread's right page, in place of the paragraph.
 * Clicking it lifts it off the page into the middle of the desk (letter/LetterView).
 */
/** The on-screen scale of an element (its page is scaled to the desk). */
const frameScaleOf = (el: HTMLElement) => {
  const inner = el.closest<HTMLElement>(".ab-inner")
  const m = inner ? /scale\(([\d.]+)\)/.exec(inner.style.transform) : null
  return m ? Number(m[1]) : 1
}

function BookEnvelope({ pw, ph, rot, dispatch }: { pw: number; ph: number; rot: number; dispatch: Go }) {
  const w = pw * 0.72
  const h = w * ENV_ASPECT
  const tilt = -4
  const open = (el: HTMLElement) => {
    letterHand.from = el.getBoundingClientRect()
    letterHand.rot = rot + tilt
    letterHand.w = w * frameScaleOf(el)
    letterHand.tucked = false
    dispatch({ type: "openLetter" })
  }
  return (
    <div
      className="ltd-env ltb-env"
      role="button"
      tabIndex={0}
      aria-label="Open the letter"
      data-cursor-keep
      style={{ width: w, height: h, transform: `translate(${pw + (pw - w) / 2}px, ${(ph - h) / 2}px) rotate(${tilt}deg)`, ["--ew" as string]: `${w}px` }}
      onClick={(e) => open(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return
        e.preventDefault()
        open(e.currentTarget)
      }}
    >
      <div className="ltd-lift">
        <Envelope />
      </div>
    </div>
  )
}

export default function AboutSpread({ frame, dispatch }: ViewProps) {
  const readyRef = useViewReady<HTMLDivElement>("about")
  const narrow = useNarrow()
  const box = useMemo(() => {
    const d = spreadDesk()
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) }
  }, [frame])

  if (narrow) {
    return (
      <PhoneSheet label="About" onBack={() => dispatch({ type: "back" })} onStep={(d) => dispatch({ type: d > 0 ? "nextSection" : "prevSection" })}>
        {/* Dvija's phone screens (18 Dec): the paragraph, then the polaroid on its own, on the page colour. */}
        <div className="ab-col">
          <p className="ab-flowcopy">
            {aboutPieces().map((p, i) => (
              <Piece key={i} p={p} dispatch={dispatch} />
            ))}
          </p>
          <img className="ab-phone-polaroid" src={ABOUT_POLAROID.src} alt="Dvija, in a polaroid" draggable={false} />
        </div>
      </PhoneSheet>
    )
  }

  const boxStyle: CSSProperties = {
    left: box.r.left,
    top: box.r.top,
    width: box.r.width,
    height: box.r.height,
    transform: `rotate(${box.r.rotDeg}deg)`,
  }
  const innerStyle: CSSProperties = { width: box.d.w, height: box.d.h, transform: `scale(${frame.scale})` }
  const pw = box.d.w / 2

  return (
    <>
      <div ref={readyRef} className="ab-box" data-blocks-scene style={boxStyle} role="region" aria-label="About">
        <div className="ab-inner" style={innerStyle}>
          <Page side="left" w={pw} h={box.d.h}>
            <Art />
          </Page>
          {/* The last page (Dvija, 18 Dec): a click on it closes the book, the cursor showing the close cross over it; its links keep the hand. */}
          <Page side="right" w={pw} h={box.d.h} onShut={() => {
            // The last page's right side closes the book from the back (scene/backClose), as it did before (Dvija, 19 Dec).
            startBackClose("about");
            dispatch({ type: "back" });
          }}>
            <h2 className="t-sr">About</h2>
            {LETTER_IN_BOOK ? null : <Text dispatch={dispatch} />}
          </Page>
          {LETTER_IN_BOOK ? <BookEnvelope pw={pw} ph={box.d.h} rot={box.r.rotDeg} dispatch={dispatch} /> : null}
        </div>
      </div>
      <Crease frame={frame} pageKey="section:about" className="ab-crease" />
    </>
  )
}
