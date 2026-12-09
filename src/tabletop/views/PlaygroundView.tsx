import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { PLAYGROUND_PIECES, type Piece } from "../content.ts"
import { BOOK_POSE, spreadDesk } from "../bookPose.ts"
import { spreadRect } from "../deskSpace.ts"
import {
  PAGE_TILE_H,
  SCATTER,
  TITLE,
  WORLD,
  canvasLayout,
  clampPan,
  panTo,
  tileSize,
} from "../playgroundLayout.ts"
import type { ViewProps } from "../views.ts"
import PhoneSheet from "./PhoneSheet.tsx"
import { useNarrow } from "./useNarrow.ts"
import "./playgroundView.css"

/**
 * Playground. {book, playground}: an HTML spread laid over the open book (same placement as WorkSpread), "Playground" in
 * handwritten orange and a few tiles scattered on it. {canvas}: the same box grows (CSS, 600 ms) from the spread's rect to
 * the whole window and becomes a pannable canvas holding every piece. Both views map to this one component, so the box
 * stays mounted and the grow/shrink is a transition on it.
 */

// The scatter data lives in playgroundLayout.ts (pure, so node can test it); re-exported here as the plan asks.
export { SCATTER }

const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
const piece = (id: string): Piece | undefined =>
  PLAYGROUND_PIECES.find((p) => p.id === id)
const tags = (p: Piece) => p.tags.map((t) => `#${t}`).join(" ")
const KEY_STEP = 120
/** On a phone the canvas is drawn smaller so several pieces fit on screen: tiles at 0.55x, the gaps between them at 0.45x (checked: no tile or label clashes). */
const PHONE_TILE_K = 0.55
const PHONE_POS_K = 0.45

function useWindowSize() {
  const [s, setS] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }))
  useEffect(() => {
    const on = () => setS({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener("resize", on)
    return () => window.removeEventListener("resize", on)
  }, [])
  return s
}

type Rect = { left: number; top: number; width: number; height: number }

export default function PlaygroundView({ dispatch, view, frame }: ViewProps) {
  const canvas = view.kind === "canvas"
  const win = useWindowSize()
  const narrow = useNarrow()
  const [openId, setOpenId] = useState<string | null>(null)
  const [from, setFrom] = useState<Rect | null>(null) // where the opened piece grows from
  const [grown, setGrown] = useState(false)
  const [ready, setReady] = useState(false) // transitions and the entrance only after the first paint
  const startedOnCanvas = useRef(canvas)

  useEffect(() => {
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => setReady(true)),
    )
    return () => cancelAnimationFrame(id)
  }, [])

  const box = useMemo(() => {
    const d = spreadDesk()
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) }
  }, [frame])

  const world = useMemo(
    () => (narrow ? { w: Math.round(WORLD.w * PHONE_POS_K), h: Math.round(WORLD.h * PHONE_POS_K) } : WORLD),
    [narrow],
  )
  const placed = useMemo(() => {
    const full = canvasLayout(PLAYGROUND_PIECES)
    if (!narrow) return full
    return full.map((t) => ({
      ...t,
      x: Math.round(t.x * PHONE_POS_K),
      y: Math.round(t.y * PHONE_POS_K),
      w: Math.round(t.w * PHONE_TILE_K),
      h: Math.round(t.h * PHONE_TILE_K),
    }))
  }, [narrow])

  // ---- pan ---------------------------------------------------------------
  const surfaceRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const pan = useRef({ x: 0, y: 0 })
  const winRef = useRef(win)
  winRef.current = win
  const paint = useCallback(() => {
    if (worldRef.current)
      worldRef.current.style.transform = `translate3d(${-pan.current.x}px, ${-pan.current.y}px, 0)`
  }, [])
  const panBy = useCallback(
    (dx: number, dy: number) => {
      const w = winRef.current
      pan.current = clampPan(
        { x: pan.current.x + dx, y: pan.current.y + dy },
        { w: w.w, h: w.h },
        world,
      )
      paint()
    },
    [paint, world],
  )

  // Start centred on the piece named in the address, else on the middle of the world. Re-clamp on resize.
  const wantId = view.kind === "canvas" ? view.pieceId : null
  useLayoutEffect(() => {
    const t = wantId ? placed.find((p) => p.id === wantId) : undefined
    pan.current = panTo(
      t ? { x: t.x, y: t.y } : { x: world.w / 2, y: world.h / 2 },
      { w: win.w, h: win.h },
      world,
    )
    paint()
    // Only when entering the canvas or naming another piece, not on every resize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas, wantId])
  useLayoutEffect(() => {
    pan.current = clampPan(pan.current, { w: win.w, h: win.h }, world)
    paint()
  }, [win.w, win.h, paint, world])

  // Wheel needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = surfaceRef.current
    if (!el || !canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (openId) return
      const k = e.deltaMode === 1 ? 32 : 1
      panBy(
        (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k,
        (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k,
      )
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [canvas, openId, panBy])

  // Arrow keys pan; Esc closes an opened piece first (and is kept from the desk's own Esc), else it goes back.
  useEffect(() => {
    if (!canvas) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openId) {
        e.stopPropagation()
        setOpenId(null)
        return
      }
      if (openId || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey)
        return
      const t = e.target
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return
      const step = e.shiftKey ? KEY_STEP * 3 : KEY_STEP
      const d: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }
      const m = d[e.key]
      if (m) {
        e.preventDefault()
        panBy(m[0], m[1])
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [canvas, openId, panBy])

  // Drag (pointer capture once it has moved), which also covers touch.
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(
    null,
  )
  const justDragged = useRef(false)
  const onPointerDown = (e: React.PointerEvent) => {
    if (openId || (e.pointerType === "mouse" && e.button !== 0)) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return
      d.moved = true
      surfaceRef.current?.setPointerCapture(e.pointerId)
      surfaceRef.current?.setAttribute("data-dragging", "")
    }
    d.x = e.clientX
    d.y = e.clientY
    panBy(-dx, -dy)
  }
  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (d.moved) {
      justDragged.current = true
      window.setTimeout(() => (justDragged.current = false), 0)
      if (surfaceRef.current?.hasPointerCapture(e.pointerId))
        surfaceRef.current.releasePointerCapture(e.pointerId)
    }
    surfaceRef.current?.removeAttribute("data-dragging")
    drag.current = null
  }

  // ---- an opened piece -----------------------------------------------------
  useEffect(() => {
    if (!canvas) setOpenId(null)
  }, [canvas])
  const open = openId ? piece(openId) : undefined
  useEffect(() => {
    if (!openId) {
      setGrown(false)
      return
    }
    if (reduced()) {
      setGrown(true)
      return
    }
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => setGrown(true)),
    )
    return () => cancelAnimationFrame(id)
  }, [openId])
  const openPiece = (id: string, el: HTMLElement) => {
    if (justDragged.current) return
    const r = el.getBoundingClientRect()
    setFrom({ left: r.left, top: r.top, width: r.width, height: r.height })
    setGrown(false)
    setOpenId(id)
  }
  const target = useMemo(() => {
    const ratio = Math.min(1.4, Math.max(0.8, open?.ratio ?? 1))
    const maxW = Math.min(win.w - 32, 640)
    const maxH = win.h - 32 - 70
    const w = Math.min(maxW, maxH * ratio)
    const h = w / ratio + 70
    return { left: (win.w - w) / 2, top: (win.h - h) / 2, width: w, height: h }
  }, [open, win])

  // ---- layout --------------------------------------------------------------
  const spreadStyle: CSSProperties = canvas || narrow
    ? {
        left: 0,
        top: 0,
        width: win.w,
        height: win.h,
        transform: "rotate(0deg)",
      }
    : {
        left: box.r.left,
        top: box.r.top,
        width: box.r.width,
        height: box.r.height,
        transform: `rotate(${box.r.rotDeg}deg)`,
      }
  const innerStyle: CSSProperties = {
    width: box.d.w,
    height: box.d.h,
    transform: `scale(${frame.scale})`,
  }
  const flat = startedOnCanvas.current && !ready

  return (
    <>
      <div
        className="pg-box"
        data-blocks-scene
        data-mode={canvas ? "canvas" : "page"}
        data-narrow={narrow || undefined}
        data-ready={ready || undefined}
        data-flat={flat || undefined}
        style={spreadStyle}
        role="region"
        aria-label="Playground"
      >
        {/* The page on the book. */}
        <div
          className="pg-page"
          aria-hidden={canvas || undefined}
          style={{ pointerEvents: canvas ? "none" : undefined }}
        >
          <div className="pg-inner" style={innerStyle}>
            <span className="pg-spine" aria-hidden />
            <h2
              className="pg-title"
              style={{
                left: TITLE.x,
                top: TITLE.y,
                width: TITLE.w,
                height: TITLE.h,
                transform: `translate(-50%, -50%) rotate(${TITLE.rot}deg)`,
              }}
            >
              Playground
            </h2>
            {SCATTER.map((s) => {
              const p = piece(s.id)
              if (!p) return null
              const sz = tileSize(p.ratio, PAGE_TILE_H)
              return (
                <button
                  key={s.id}
                  type="button"
                  className="pg-tile"
                  data-hot={p.interactive || undefined}
                  tabIndex={canvas ? -1 : 0}
                  aria-label={`Open the canvas at ${p.title}`}
                  style={{
                    left: s.x,
                    top: s.y,
                    width: sz.w,
                    height: sz.h,
                    transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
                  }}
                  onClick={() =>
                    dispatch({ type: "openCanvas", pieceId: s.id })
                  }
                />
              )
            })}
          </div>
        </div>

        {/* The canvas. */}
        <div
          ref={surfaceRef}
          className="pg-surface"
          aria-hidden={!canvas || undefined}
          style={{ pointerEvents: canvas ? "auto" : "none" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        >
          <div
            ref={worldRef}
            className="pg-world"
            style={{ width: world.w, height: world.h }}
          >
            {placed.map((t) => {
              const p = piece(t.id)
              if (!p) return null
              return (
                <button
                  key={t.id}
                  type="button"
                  className="pg-piece"
                  data-pick={t.id === wantId || undefined}
                  tabIndex={canvas ? 0 : -1}
                  aria-label={`Open ${p.title}`}
                  style={{
                    left: t.x,
                    top: t.y,
                    width: t.w,
                    transform: `translate(-50%, -50%) rotate(${t.rot}deg)`,
                  }}
                  onClick={(e) => openPiece(t.id, e.currentTarget)}
                >
                  <span
                    className="art"
                    style={{ aspectRatio: String(p.ratio), background: p.tint }}
                  >
                    {p.interactive ? (
                      <span className="badge">Interactive</span>
                    ) : null}
                  </span>
                  <span className="ttl">{p.title}</span>
                  <span className="tg">{tags(p)}</span>
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className="pg-back"
            tabIndex={canvas ? 0 : -1}
            onClick={() => dispatch({ type: "back" })}
          >
            ← Back
          </button>
          <p className="pg-hint" aria-hidden>
            drag to look around
          </p>
        </div>
      </div>
      {narrow && !canvas ? (
        <PhoneSheet label="Playground" className="pg-sheet" onBack={() => dispatch({ type: "back" })}>
          <h2 className="pg-sheet-h">Playground</h2>
          <div className="pg-grid">
            {SCATTER.map((s) => {
              const p = piece(s.id)
              if (!p) return null
              return (
                <button
                  key={s.id}
                  type="button"
                  className="pg-gtile"
                  aria-label={`Open the canvas at ${p.title}`}
                  onClick={() => dispatch({ type: "openCanvas", pieceId: s.id })}
                >
                  <span className="art" data-hot={p.interactive || undefined} style={{ aspectRatio: String(p.ratio) }} />
                  <span className="ttl">{p.title}</span>
                </button>
              )
            })}
          </div>
        </PhoneSheet>
      ) : null}
      {open ? (
        <div className="pg-scrim" onClick={() => setOpenId(null)}>
          <article
            className="pg-open"
            role="dialog"
            aria-label={open.title}
            data-grown={grown || undefined}
            style={grown || !from ? target : from}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="stage" style={{ background: open.tint }}>
              {open.interactive ? (
                <p>
                  An interactive piece lives here, ready to use once shipped.
                </p>
              ) : null}
            </div>
            <div className="meta">
              <div>
                <h3>{open.title}</h3>
                <p>{tags(open)}</p>
              </div>
              <button type="button" onClick={() => setOpenId(null)}>
                Close
              </button>
            </div>
          </article>
        </div>
      ) : null}
    </>
  )
}
