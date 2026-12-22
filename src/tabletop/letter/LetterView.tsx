import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import CloseX from "../CloseX.tsx";
import type { ViewProps } from "../views.ts";
import { INK_MIN, inkUsed, SOAK_MS, drawPrint, mask, printCss, useTheme, type Art, type Print } from "../playground/items/stamp/ink.ts";
import { pat, thunk, tick, unlockStampAudio } from "../playground/items/stamp/stampAudio.ts";
import Envelope, { ENV_ASPECT, LETTER_FOLD, LETTER_PANEL } from "./Envelope.tsx";
import { faceOf, handStamps } from "./handStamps.ts";
import { LETTER, type LetterPanel } from "./letterCopy.ts";
import { envSide, letterHand, surfacePrints, type PrintSurfaceId } from "./letterHand.ts";
import { StickerFace, StickerStyles, aspectOf } from "./StickerFace.tsx";
import { newUid, pick, revealStickers, type Kind } from "./stickerStore.ts";
import { COASTER_BOX, RESUME_BOX } from "../figmaLayout.ts";
import { LETTER_BOX } from "./DeskEnvelope.tsx";
import { handFromDesk } from "./DeskEnvelope.tsx";
import { LETTER_IN_BOOK } from "./placement.ts";
import { bookCorners } from "../sceneHit.ts";
import "./letter.css";

/**
 * The pull, from how far the hand has dragged (0 to 1) to how far out the letter is (0 to 0.9, then it pops out). Free to half out;
 * from 0.5 to 0.6 the effort, half the drag for a tenth of the way, easing in so it tightens; then quick to 0.9.
 */
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const FREE = 0.32, STUCK = 0.82;
function pullOfRaw(r: number) {
  if (r <= FREE) return (0.5 * r) / FREE;
  if (r <= STUCK) {
    const t = (r - FREE) / (STUCK - FREE);
    return 0.5 + 0.1 * t * t;
  }
  return 0.6 + (0.3 * (r - STUCK)) / (1 - STUCK);
}
function rawOfPull(p: number) {
  if (p <= 0.5) return (p / 0.5) * FREE;
  if (p <= 0.6) return FREE + Math.sqrt((p - 0.5) / 0.1) * (STUCK - FREE);
  return STUCK + ((Math.min(p, 0.9) - 0.6) / 0.3) * (1 - STUCK);
}

/** The letter's prints: smoother than the Playground stamp's, and slower to come up. */
const SOFT = 0.6;
const FINE = 2.5; // smaller specks in the prints (Dvija, 21 Dec)
const PRESS_MS = 1100;

/**
 * The open letter (Dvija, 21 Dec), in place of the About spread. Decided with her, question by question:
 * - One maroon envelope, translucent like glassine, with one white trifold letter and the About polaroid inside.
 * - Picked up (from the desk pile, the About page, or the nav's About) it comes to the middle; the flap opens on its own, and a stamper
 *   tray slides in: an ink pad and two stamps, her rock-on and peace hands. Stamping the outside is optional; the prints stay on it.
 * - Drag the folded letter up out of the envelope: as it leaves, small stickers burst out like confetti and land on the desk, where they
 *   stay (piling up, kept across visits, free to peel and move; stickerStore.ts).
 * - Keep dragging it down toward you: it unfolds panel by panel, the polaroid sliding out with it.
 * - Closing (the cross, Esc, or a click on the desk around it) folds it, slides it back in with the polaroid, shuts the flap and puts
 *   the envelope back where it came from.
 * A plain click on the letter does the next step too, and Enter on it, so no one has to drag.
 */

type Phase = "arrive" | "open" | "out" | "read" | "closing";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
type Pt = { x: number; y: number };
/** A point along a cubic Bézier. */
function bez(t: number, a: Pt, b: Pt, c: Pt, d: Pt): Pt {
  const m = 1 - t;
  const w0 = m * m * m, w1 = 3 * m * m * t, w2 = 3 * m * t * t, w3 = t * t * t;
  return { x: w0 * a.x + w1 * b.x + w2 * c.x + w3 * d.x, y: w0 * a.y + w1 * b.y + w2 * c.y + w3 * d.y };
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Runs `f` from 0 to 1 over `ms` (eased), resolving at the end. A new tween on the same key stops the old one. */
const running = new Map<string, number>();
function tween(key: string, ms: number, f: (t: number) => void): Promise<void> {
  cancelAnimationFrame(running.get(key) ?? 0);
  if (reduced() || ms <= 0) {
    f(1);
    return Promise.resolve();
  }
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now: number) => {
      const t = clamp((now - t0) / ms);
      f(ease(t));
      if (t < 1) running.set(key, requestAnimationFrame(step));
      else {
        running.delete(key);
        done();
      }
    };
    running.set(key, requestAnimationFrame(step));
  });
}
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, reduced() ? 0 : ms));

/** The window's size, kept current. */
function useWindow() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [s, set] = useState(read);
  useEffect(() => {
    const on = () => set(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return s;
}

/** One panel of the trifold: its words on the front, plain paper behind. */
/**
 * One line of the letter: words and links ([words](href)). Text only (Dvija, 22 Dec: "remove the sticker, just keep the text"): any
 * {name} sticker left in the copy is dropped, with the space it stood in.
 */
function Line({ text: raw }: { text: string }) {
  const text = raw
    .replace(/\s*\{[a-z0-9-]+(?::\d[lr]?)?\}\s*/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  const out: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const href = m[2];
    out.push(
      <a key={m.index} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" data-chat={href === "/contact" || undefined}>
        {m[1]}
      </a>,
    );
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/**
 * The letter is one sheet of writing folded in three (Dvija, 21 Dec: not paragraphs, written straight on): each panel is a window onto
 * the same writing, the second and third shifted up by one and two panels, so lines run on across the folds as on real paper.
 */
function Panel({ i, stamps }: { i: number; stamps?: React.ReactNode }) {
  const paras = LETTER.flatMap((p) => p.paras);
  const sign = LETTER.flatMap((p) => p.sign ?? []);
  return (
    <>
      <div className="lt-pface lt-pfront" aria-hidden={i > 0 || undefined}>
        <div className="lt-flow" style={{ top: `${-100 * i}%` }}>
          {paras.map((t, j) => (
            <span key={j} className="lt-p">
              <Line text={t} />
            </span>
          ))}
          {sign.length ? (
            <span className="lt-sign">
              {sign.map((t, j) => (
                <span key={j}>
                  <Line text={t} />
                </span>
              ))}
            </span>
          ) : null}
        </div>
        {stamps}
      </div>
      <div className="lt-pface lt-pback" />
    </>
  );
}

/** A small rubber stamp: its block with the hand on the face, as the Stamp tool's stamp body. */
function StampBlock({ art, press = 0, ink, level }: { art: Art; press?: number; ink: string; level: number }) {
  return (
    <span className="lt-sb" style={{ ["--press" as string]: press } as CSSProperties}>
      <span className="lt-sb-base">
        <i style={{ background: ink, opacity: level >= DRY ? 0.3 + 0.7 * level : 0, height: level >= DRY ? `${4 + 26 * level}%` : "0%" }} />
      </span>
      <span className="lt-sb-top">
        {faceOf(art.id) ? (
          <img className="lt-sb-fill" src={faceOf(art.id)} alt="" draggable={false} />
        ) : (
          <span className="lt-sb-face" style={{ ["--m" as string]: art.kind === "img" ? `url(${art.url})` : "none" } as CSSProperties} />
        )}
      </span>
    </span>
  );
}

/** Below this much ink the stamp is dry and prints nothing. */
const DRY = 0.08;
/** The ink: one colour, no picker (Dvija, 21 Dec), the yellow of the star on the stamp. */
const PAD_INK = "#FFE168"; // the favicon star's yellow (Dvija, 21 Dec)

type Flyer = { uid: string; kind: Kind; w: number; r: number; from: { x: number; y: number }; to: { x: number; y: number }; delay: number; landed: boolean; ghost?: boolean; gone?: number };

export default function LetterView({ dispatch, frame }: ViewProps) {
  const win = useWindow();
  const theme = useTheme();

  // ---------- Sizes ----------
  // The open page is a letter sheet, 8.5 x 11 (Dvija, 21 Dec), folded in three, fitted to the window. The envelope is 4 wide to 3
  // tall; folded, the letter spans its width and sits in its top half. Drawn at reading size, scaled by k while in the envelope.
  const PANEL = LETTER_PANEL;
  const pw = Math.round(Math.min(760, win.w * 0.59, (win.h * 0.92) / 3 / PANEL));
  const ph = pw * PANEL;
  // The envelope: the red box Dvija drew, about 0.69 of the window wide. Its flap is half its height, so shut it covers the pocket's
  // opening (as in Figma), and open it stands that far above, so the whole of it is kept in the window too.
  const envW = Math.round(Math.min(900, win.w * 0.69, win.h * 0.74));
  const envH = envW * ENV_ASPECT;
  // The ink pad is the white box she drew: a tall steel tin beside the envelope.
  // Small enough that the tray fits left of the open letter, so it never has to move (Dvija, 21 Dec).
  const padW = Math.round(Math.max(120, Math.min(225, win.w * 0.19, win.w / 2 - pw / 2 - 44)));
  const k = (envW * LETTER_FOLD.w) / pw;
  const cx = win.w / 2;
  const cy = win.h / 2;
  // A little right of centre, leaving the left for the stamp tray (Dvija, 21 Dec: the tray on the left).
  const E = { x: cx + envW * 0.12, y: cy + envH * 0.26 };
  const envLeft = E.x - envW / 2, envTop = E.y - envH / 2;
  // Folded, it fills the envelope's height as marked; this stretch eases out as it unfolds.
  const syFold = (LETTER_FOLD.h * envH) / (ph * k);
  const phk = ph * k * syFold;
  const yIn = envTop + envH * LETTER_FOLD.top + phk / 2;
  // Out of the envelope, above it, but not so far up that most of it leaves the window.
  const yOut = Math.max(envTop - phk / 2 - 12, phk * 0.15 + 24);

  // ---------- State ----------
  // Where it was picked up from, kept for the way back. The nav's About picks it up from the desk pile too, when it lies there.
  const [hand] = useState(() => {
    if (!letterHand.from && !LETTER_IN_BOOK) handFromDesk(document.querySelector<HTMLElement>(".ltd-env"), frame);
    return { ...letterHand };
  });
  useEffect(
    () => () => {
      letterHand.from = null;
      letterHand.tucked = false;
    },
    [],
  );
  const [phase, setPhase] = useState<Phase>("arrive");
  const [arrive, setArrive] = useState(0);
  const [flap, setFlap] = useState(0);
  /** The envelope turned over: 0 flap side up, 1 front up. It comes front up if it was last put back that way (Dvija, 22 Dec). */
  const [spin, setSpin] = useState(() => (envSide.front ? 1 : 0));
  const [tray, setTray] = useState(0);
  const [pull, setPull] = useState(0);
  const [u, setU] = useState(0);
  // Out of the envelope, the letter comes down in front of it, folded, before it opens (Dvija, 21 Dec): 0 up top, 1 down.
  const [down, setDown] = useState(0);
  const [fade, setFade] = useState(0);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  // The handful that will burst out, already in the envelope in front of the letter, seen through the glassine (Dvija, 21 Dec).
  const [inside] = useState(() =>
    pick().map((h, i, all) => ({ ...h, fx: 0.14 + (0.72 * (i + 0.5)) / all.length + (Math.random() - 0.5) * 0.06, fy: 0.62 + Math.random() * 0.2 })),
  );
  const [burst0, setBurst0] = useState(false);
  // The burst, read when the stickers are stuck to the desk (on close, or if the view goes away first).
  const flyersRef = useRef<Flyer[]>([]);
  flyersRef.current = flyers;
  const st = useRef({ phase, pull, u, down });
  st.current = { phase, pull, u, down };
  const done = useRef(false);

  // ---------- Stamps ----------
  const [arts, setArts] = useState<Art[]>([]);
  const [holding, setHolding] = useState<string | null>(null);
  const padInk = PAD_INK;
  const [stampInk, setStampInk] = useState<string | null>(null);
  // It starts dry (Dvija, 21 Dec): nothing prints until it has been inked on the pad, and it runs dry again after a few prints.
  const [level, setLevel] = useState(0);
  const [soaking, setSoaking] = useState(false);
  const [press, setPress] = useState(0);
  const ink = stampInk ?? padInk;
  const held = arts.find((a) => a.id === holding) ?? null;
  const handRef = useRef<HTMLDivElement>(null);
  // Every surface that takes a stamp: its box, its kept prints' canvas, and the canvas for the print being pressed.
  const surfaces = useRef(new Map<PrintSurfaceId, { el: HTMLDivElement; prints: HTMLCanvasElement; live: HTMLCanvasElement }>());
  const pressRef = useRef<{ sid: PrintSurfaceId; x: number; y: number; t0: number; r: number; seed: number; raf: number; dry: boolean } | null>(null);
  const soakRef = useRef<{ raf: number; last: number } | null>(null);
  const drawToken = useRef<Partial<Record<PrintSurfaceId, number>>>({});
  /** The polaroid's turn on screen, for finding where a stamp lands on it. */
  const polTurn = useRef(0);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const printPx = Math.round(printCss(envW) * dpr);

  useEffect(() => {
    void handStamps().then(setArts);
  }, []);

  /** One surface's kept prints, drawn again (when it mounts, at open, and after a resize). */
  const drawSurface = useCallback(
    async (sid: PrintSurfaceId) => {
      const sf = surfaces.current.get(sid);
      if (!sf || !arts.length) return;
      // Masks first, then clear and draw in one go, and only the latest call draws: overlapping redraws once stacked a print twice,
      // so an earlier print turned darker when the next one went down (Dvija, 21 Dec).
      const token = (drawToken.current[sid] = (drawToken.current[sid] ?? 0) + 1);
      const list = [...surfacePrints[sid]];
      const ms = await Promise.all(list.map((pr) => {
        const a = arts.find((x) => x.id === pr.art);
        return a ? mask(a, printPx) : null;
      }));
      if (drawToken.current[sid] !== token || surfaces.current.get(sid) !== sf) return;
      const W = sf.el.offsetWidth, H = sf.el.offsetHeight;
      const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (sf.prints.width !== cw || sf.prints.height !== ch) {
        for (const cv of [sf.prints, sf.live]) {
          cv.width = cw;
          cv.height = ch;
        }
      }
      const g = sf.prints.getContext("2d")!;
      g.clearRect(0, 0, cw, ch);
      list.forEach((pr, i) => {
        const m = ms[i];
        if (m) drawPrint(g, pr, m, W, H, dpr, SOFT, FINE);
      });
    },
    [arts, dpr, printPx],
  );
  useLayoutEffect(() => {
    for (const sid of surfaces.current.keys()) void drawSurface(sid);
  }, [drawSurface, envW, pw]);
  /** A surface's box and canvases, kept as they mount (the letter's panels mount again when it leaves the envelope). */
  const surfaceRef = (sid: PrintSurfaceId) => (el: HTMLDivElement | null) => {
    if (!el) {
      surfaces.current.delete(sid);
      return;
    }
    const [prints, live] = el.querySelectorAll("canvas");
    const had = surfaces.current.get(sid)?.el === el;
    surfaces.current.set(sid, { el, prints, live });
    if (!had) void drawSurface(sid);
  };

  const moveHand = (x: number, y: number, p = 0) => {
    const el = handRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    el.style.transform = `translate(${x - w / 2}px, ${y - w / 2 - p * 0.11 * w}px)`;
  };
  /** The tips pop up as chat bubbles on the holder while the pointer is over it (Dvija, 21 Dec). */
  const [overHolder, setOverHolder] = useState(false);
  const [overPad, setOverPad] = useState(false);

  // The print comes up slowly, faint at first (Dvija, 21 Dec): eased, over longer than the Playground stamp's press.
  const pressure = (t0: number) => {
    const t = Math.min(1, (performance.now() - t0) / PRESS_MS);
    return 0.08 + 0.92 * (1 - (1 - t) * (1 - t));
  };
  const printAt = (s: { x: number; y: number; r: number; seed: number }, p: number): Print => ({
    art: held!.id,
    ink,
    x: s.x,
    y: s.y,
    r: s.r,
    p,
    level,
    seed: s.seed,
  });

  /** Where stamping is open: the envelope's front and its open flap until the letter comes out; then the letter, once it is fully
   *  open (Dvija, 21 Dec: the yellow shows on white paper, so the letter too). */
  const canStamp = (sid: PrintSurfaceId) => {
    const { phase: ph0, u: u0 } = st.current;
    if (sid === "env" || sid === "flap") return ph0 === "open" || ph0 === "out";
    // The polaroid and the letter, once the letter is open (the polaroid has hung in its place beside it by then).
    return ph0 === "read" && u0 >= 1;
  };
  const stampDown = (sid: PrintSurfaceId) => (e: ReactPointerEvent<HTMLDivElement>) => {
    const sf = surfaces.current.get(sid);
    if (!held || !sf || e.button !== 0 || !canStamp(sid)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    unlockStampAudio();
    // As fractions of the surface as it is seen (its box on screen), so a turned or flipped surface (the open flap) still lands right.
    const r = sf.el.getBoundingClientRect();
    let fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, turn = 0;
    if (sid === "pol") {
      // The polaroid is turned on the page: undo its turn about its centre to find the spot on the photo itself.
      turn = polTurn.current;
      const a = (-turn * Math.PI) / 180, W = sf.el.offsetWidth, H = sf.el.offsetHeight;
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      fx = (dx * Math.cos(a) - dy * Math.sin(a)) / W + 0.5;
      fy = (dx * Math.sin(a) + dy * Math.cos(a)) / H + 0.5;
    }
    const s = { sid, x: fx, y: fy, t0: performance.now(), r: (Math.random() - 0.5) * 28 - turn, seed: Math.random(), raf: 0, dry: stampInk === null || level < DRY };
    pressRef.current = s;
    handRef.current?.style.setProperty("--rot", `${s.r}deg`);
    thunk(0.45 + 0.55 * level);
    let last = -1;
    const step = () => {
      if (pressRef.current !== s) return;
      const p = pressure(s.t0);
      setPress(p);
      moveHand(e.clientX, e.clientY, p);
      if (!s.dry && (p - last > 0.06 || (p === 1 && last !== 1))) {
        last = p;
        void mask(held, printPx).then((m) => {
          if (pressRef.current !== s) return;
          const g = sf.live.getContext("2d")!;
          g.clearRect(0, 0, sf.live.width, sf.live.height);
          drawPrint(g, printAt(s, p), m, sf.el.offsetWidth, sf.el.offsetHeight, dpr, SOFT, FINE);
        });
      }
      if (p < 1) s.raf = requestAnimationFrame(step);
    };
    step();
  };
  const stampUp = () => {
    const s = pressRef.current;
    if (!s || !held) return;
    cancelAnimationFrame(s.raf);
    pressRef.current = null;
    const pr = printAt(s, pressure(s.t0));
    setPress(0);
    handRef.current?.style.setProperty("--rot", "0deg");
    // Dry, it presses but leaves nothing.
    if (s.dry) return;
    // Too little left to print is none at all, so the base never shows ink that will not stamp.
    setLevel((l) => (l - inkUsed(pr.p) < DRY ? 0 : l - inkUsed(pr.p)));
    const list = surfacePrints[s.sid];
    list.push(pr);
    if (list.length > 40) list.shift();
    const sf = surfaces.current.get(s.sid);
    // The kept canvas is redrawn whole, then the live one cleared, so the print stays as it was when lifted.
    void drawSurface(s.sid).then(() => sf?.live.getContext("2d")?.clearRect(0, 0, sf.live.width, sf.live.height));
  };
  /** A surface that takes a stamp. */
  const printSurface = (sid: PrintSurfaceId, cls: string) => (
    <div ref={surfaceRef(sid)} className={`lt-printface ${cls}`} data-stamping={held && canStamp(sid) ? "" : undefined} onPointerDown={stampDown(sid)} onPointerUp={stampUp}>
      <canvas />
      <canvas />
    </div>
  );

  const soakStart = (e: ReactPointerEvent) => {
    e.stopPropagation();
    if (!held || soakRef.current) return;
    unlockStampAudio();
    pat();
    if (stampInk !== null && stampInk !== padInk) setLevel(INK_MIN);
    setStampInk(padInk);
    setSoaking(true);
    const s = { raf: 0, last: performance.now() };
    soakRef.current = s;
    const step = (now: number) => {
      if (soakRef.current !== s) return;
      setLevel((l) => Math.min(1, l + (now - s.last) / SOAK_MS));
      s.last = now;
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  };
  const soakEnd = () => {
    const s = soakRef.current;
    if (!s) return;
    cancelAnimationFrame(s.raf);
    soakRef.current = null;
    setSoaking(false);
  };

  const pickUp = (id: string, e: ReactPointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    unlockStampAudio();
    tick();
    setHolding((h) => (h === id ? null : id));
    requestAnimationFrame(() => moveHand(e.clientX, e.clientY));
  };

  // ---------- The sticker burst ----------
  /**
   * Where a sticker may land (Dvija, 21 Dec): on bare desk only, out at the edges, never on the book, the résumé, the phone, the cup,
   * the envelope's own spot, the nav, or where the open letter and its polaroid will lie. Screen px in, desk px out.
   */
  const spots = (n: number): Pt[] => {
    const toPx = (p: Pt) => ({ x: frame.ox + p.x * frame.scale, y: frame.oy + p.y * frame.scale });
    const rectPoly = (b: { cx: number; cy: number; w: number; h: number; rot: number }, pad = 0) => {
      const t = (b.rot * Math.PI) / 180, hw = b.w / 2 + pad, hh = b.h / 2 + pad;
      return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => toPx({ x: b.cx + u * Math.cos(t) - v * Math.sin(t), y: b.cy + u * Math.sin(t) + v * Math.cos(t) }));
    };
    const inPoly = (p: Pt, poly: Pt[]) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
      }
      return c;
    };
    const fromRect = (r: DOMRect | undefined, pad = 0) => (r ? [{ x: r.left - pad, y: r.top - pad }, { x: r.right + pad, y: r.top - pad }, { x: r.right + pad, y: r.bottom + pad }, { x: r.left - pad, y: r.bottom + pad }] : null);
    const R = RESUME_BOX as unknown as { cx: number; cy: number; w: number; h: number; rot: number };
    const polys = [
      rectPoly(R, 14),
      bookCorners().map(toPx),
      rectPoly(LETTER_BOX, 10),
      fromRect(document.querySelector(".sb-phone")?.getBoundingClientRect(), 8),
      fromRect(document.querySelector(".dc-nav")?.getBoundingClientRect(), 20),
      fromRect(new DOMRect(cx - pw / 2 - 12, cy - 1.5 * ph - 12, pw + 24 + polW * 0.75, 3 * ph + 24)),
      fromRect(new DOMRect(envLeft - 20, envTop - envH, envW + 40, envH * 2 + 20)),
      // The stamp tray, which stays put on the left (Dvija, 21 Dec).
      fromRect(document.querySelector(".lt-tray")?.getBoundingClientRect(), 10),
    ].filter(Boolean) as Pt[][];
    const cup = toPx(COASTER_BOX.c), cupR = (COASTER_BOX.d / 2) * frame.scale + 24;
    const desk = { l: Math.max(24, frame.ox + 20), t: Math.max(24, frame.oy + 20), r: Math.min(win.w - 24, frame.ox + 1480 * frame.scale), b: Math.min(win.h - 24, frame.oy + 980 * frame.scale) };
    const ok = (p: Pt, got: Pt[], gap: number) =>
      p.x > desk.l && p.x < desk.r && p.y > desk.t && p.y < desk.b &&
      !polys.some((q) => inPoly(p, q)) && Math.hypot(p.x - cup.x, p.y - cup.y) >= cupR && !got.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < gap);
    // All round, not to one side (Dvija, 21 Dec): one sticker to each slice of the circle about the middle of the screen, as far out as
    // the slice has bare desk; a slice with none gives its sticker to anywhere still bare.
    const got: Pt[] = [];
    const turn0 = Math.random() * Math.PI * 2;
    const far = Math.hypot(win.w, win.h) / 2;
    for (let i = 0; i < n; i++) {
      let best: Pt | null = null;
      for (let tries = 0; tries < 400 && !best; tries++) {
        const a = turn0 + ((i + Math.random()) / n) * Math.PI * 2;
        const d = lerp(0.25, 1, Math.random()) * far;
        const p = { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d };
        if (ok(p, got, 90)) best = p;
      }
      if (best) got.push(best);
    }
    for (let tries = 0; got.length < n && tries < 2500; tries++) {
      const p = { x: lerp(desk.l, desk.r, Math.random()), y: lerp(desk.t, desk.b, Math.random()) };
      if (ok(p, got, 80 - Math.min(40, tries / 40))) got.push(p);
    }
    // Nowhere left (a tiny window): the screen's corners.
    while (got.length < n) got.push({ x: got.length % 2 ? win.w - 50 : 50, y: lerp(80, win.h - 80, Math.random()) });
    return got.map((p) => ({ x: (p.x - frame.ox) / frame.scale, y: (p.y - frame.oy) / frame.scale }));
  };

  const burst = () => {
    // The five stickers that were waiting in the envelope burst out with the letter as the confetti, and land all round (Dvija, 21 Dec):
    // five each time, no extras.
    revealStickers();
    setBurst0(true);
    const land = spots(inside.length);
    const startOf = (fx: number, fy: number) => ({ x: envLeft + fx * envW, y: envTop + fy * envH });
    // Each one vanishes a few seconds after it lands, one by one, between about 5 and 10 seconds in, in a shuffled order (Dvija, 21 Dec).
    const order = inside.map((_, i) => i).sort(() => Math.random() - 0.5);
    const landing: Flyer[] = inside.map((h, i) => ({ uid: newUid(), kind: h.kind, w: h.w, r: h.r, from: startOf(h.fx, h.fy), to: land[i], delay: i * 60, landed: false, gone: 3200 + order.indexOf(i) * 1150 + Math.random() * 300 }));
    setFlyers(landing);
  };
  /** A sticker that has faded away: gone for good (Dvija, 21 Dec: the confetti disappears; it no longer joins the desk). */
  const settle = (f: Flyer) => {
    f.landed = true;
    setFlyers((list) => list.filter((x) => x.uid !== f.uid));
  };
  /** Put away before they have all gone, the rest just go with the letter: nothing is kept on the desk. */
  const commitStickers = useCallback(() => {
    done.current = true;
  }, []);
  useEffect(() => () => commitStickers(), [commitStickers]);

  // ---------- The flow ----------
  useEffect(() => {
    let live = true;
    void (async () => {
      await tween("arrive", 1300, (t) => live && setArrive(t));
      if (!live) return;
      // Front up from the desk: it turns over to its flap side before the flap opens.
      if (envSide.front) {
        await tween("spin", 620, (t) => live && setSpin(1 - easeInOut(t)));
        if (!live) return;
        envSide.front = false;
      }
      await wait(120);
      setPhase("open");
      void tween("tray", 560, (t) => live && setTray(t));
      await tween("flap", 520, (t) => live && setFlap(t));
    })();
    return () => {
      live = false;
    };
  }, []);

  const pullOut = async () => {
    setPhase("out");
    const from = st.current.pull;
    await tween("pull", 380 * (1 - from) + 80, (t) => setPull(lerp(from, 1, t)));
    // Free, it comes down over the envelope, and only opens once it is there (Dvija, 21 Dec): no second drag, no opening at the top.
    await tween("down", 620, (t) => setDown(easeInOut(t)));
    await wait(80);
    if (st.current.phase !== "out") return;
    // The stickers burst out as it opens, both at once (Dvija, 22 Dec).
    burst();
    void unfold();
  };
  const unfold = async () => {
    setPhase("read");
    // The pad and stamp stay out, moving aside (Dvija, 21 Dec).
    const from = st.current.u;
    await tween("u", 900 * (1 - from) + 100, (t) => setU(lerp(from, 1, t)));
  };

  const close = useCallback(async () => {
    if (st.current.phase === "closing") return;
    setHolding(null);
    setPhase("closing");
    const { u: u0, pull: p0, down: d0 } = st.current;
    if (u0 > 0) await tween("u", 800 * u0, (t) => setU(lerp(u0, 0, t)));
    if (d0 > 0) await tween("down", 480 * d0, (t) => setDown(lerp(d0, 0, t)));
    void tween("tray", 300, (t) => setTray((v) => Math.min(v, 1 - t)));
    if (p0 > 0) await tween("pull", 520 * p0, (t) => setPull(lerp(p0, 0, t)));
    await tween("flap", 420, (t) => setFlap(1 - t));
    // Shut, it turns over, then goes back to its place front up (Dvija, 22 Dec).
    await tween("spin", 620, (t) => setSpin(easeInOut(t)));
    envSide.front = true;
    commitStickers();
    await Promise.all([tween("arrive", 1100, (t) => setArrive(1 - t)), tween("fade", 1100, (t) => setFade(t))]);
    dispatch({ type: "back" });
  }, [commitStickers, dispatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      if (holding) setHolding(null);
      else void close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close, holding]);

  // ---------- Dragging the letter ----------
  const drag = useRef<{ id: number; y0: number; x0: number; base: number; moved: boolean } | null>(null);
  const letterDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ph0 = st.current.phase;
    if (e.button !== 0 || ph0 !== "open") return;
    if ((e.target as Element).closest("a")) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, y0: e.clientY, x0: e.clientX, base: ph0 === "open" ? rawOfPull(st.current.pull) : st.current.u, moved: false };
  };
  const letterMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0;
    if (Math.abs(dy) + Math.abs(e.clientX - d.x0) > 5) d.moved = true;
    if (!d.moved) return;
    if (st.current.phase === "open") {
      // It slides freely to half out, then sticks (Dvija, 21 Dec): from half to 60% out it takes a long, hard pull, then it comes the
      // rest of the way and pops free with the stickers. Never more drag than there is room for above where it was grabbed.
      const reach = Math.max(80, Math.min((yIn - yOut) * 1.8, d.y0 - 24));
      const raw = clamp(d.base - dy / reach);
      setPull(pullOfRaw(raw));
      if (raw >= 1) {
        drag.current = null;
        void pullOut();
      }
    }
  };
  const letterUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const ph0 = st.current.phase;
    if (ph0 === "open") {
      // Let go before it is out and it slips back in; a tap does nothing (Enter or Space still take it out).
      {
        const p0 = st.current.pull;
        void tween("pull", 300, (t) => setPull(lerp(p0, 0, t)));
      }
    }
  };
  const letterKey = (e: ReactKeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (st.current.phase === "open") void pullOut();
  };

  // ---------- Where everything is ----------
  // Arrival: from where it was picked up (or from below), to the middle.
  // From under the book (Dvija, 21 Dec): it slides out to the left first, still on end, swings round below, turns flat, then comes to
  // the middle, and only then does the flap open. Putting it away runs the same path backwards.
  const from = hand.from;
  const P0 = from ? { x: from.left + from.width / 2, y: from.top + from.height / 2 } : { x: E.x, y: win.h + envH };
  const startS = from ? (hand.w || from.width) / envW : 0.9;
  const startR = from ? hand.rot : -6;
  const a = arrive;
  const tucked = !!from && hand.tucked;
  let at: Pt;
  if (tucked) {
    const side = (hand.w || envW) * ENV_ASPECT; // its short side, across the screen while it stands on end
    at = bez(a, P0, { x: P0.x - 1.8 * side, y: P0.y + 0.15 * side }, { x: P0.x - 1.4 * side, y: E.y + envH * 0.55 }, E);
  } else at = { x: lerp(P0.x, E.x, a), y: lerp(P0.y, E.y, a) };
  const turn = tucked ? smooth(clamp((a - 0.45) / 0.45)) : a;
  const grow = tucked ? smooth(clamp((a - 0.42) / 0.58)) : a;
  const envX = at.x;
  const envY = at.y + u * win.h * 0.62;
  const envS = lerp(startS, 1, grow) * (1 - u * 0.12);
  const envR = lerp(startR, 0, turn);
  // While it is still sliding out, the book lies on top of it: hide the part under the book's footprint.
  let tuckClip: string | undefined;
  if (tucked && a < 0.45 && (phase === "arrive" || phase === "closing")) {
    const c = bookCorners().map((p) => `${(frame.ox + p.x * frame.scale).toFixed(1)} ${(frame.oy + p.y * frame.scale).toFixed(1)}`);
    tuckClip = `path(evenodd, "M0 0 H${win.w} V${win.h} H0 Z M${c[0]} L${c[1]} L${c[2]} L${c[3]} Z")`;
  }

  // The letter's centre and scale. Inside the envelope, or carried out of it, then drawn to the middle as it unfolds.
  // Up out of the envelope, then down over it to the middle, folded; it opens there.
  const yDown = lerp(yOut, cy, down);
  const xDown = lerp(E.x, cx, down);
  const ly = u > 0 ? lerp(yDown, cy, u) : down > 0 ? yDown : lerp(yIn, yOut, pull);
  const lx = u > 0 ? lerp(xDown, cx, u) : xDown;
  const ls = lerp(k, 1, u);
  // The effort, felt (Dvija, 21 Dec): from half out the envelope is tugged up with the letter, most at 60%, then settles as it comes free.
  const tug = phase !== "open" || u > 0 ? 0 : pull <= 0.5 ? 0 : pull <= 0.6 ? (pull - 0.5) / 0.1 : clamp(1 - (pull - 0.6) / 0.12);
  const inEnvelope = phase === "arrive" || (pull < 1 && u === 0);
  const lift = pull >= 1 || u > 0;

  // Suggestions, not orders (Dvija, 21 Dec). What is about ink sits on the pad, what is about the stamp sits on its holder.
  const dry = stampInk === null || level < DRY;
  const padTips = !holding
    ? ["Ink for the stamp, once it’s in hand"]
    : level >= 1
      ? ["All done"]
      : soaking
        ? ["Soaking it up…"]
      : dry
        ? ["Looks a little dry", "Hold it here for a moment?"]
        : ["A touch more ink, if you like"];
  const holderTips = !holding
    ? ["Fancy leaving a mark?"]
    : dry
      ? ["It can rest back here anytime"]
      : [phase === "read" ? "A star on the letter, maybe?" : "A star on the envelope, maybe?", "It can rest back here when you’re done"];
  const tips = [...holderTips, ...padTips];

  // The polaroid: tucked behind the letter in the envelope, then out beside the letter's top right as it unfolds.
  const polW = envW * 0.36;
  const polH = polW * (667.709 / 535.067);
  // Figma (05 · Letter): peeking out of the envelope at the right, in front of the letter; rising with it on its right side; then, the
  // letter open, hanging off its lower right edge.
  const polIn = { x: E.x + envW * 0.29, y: envTop + envH * 0.36, s: 1, r: 6 };
  const polMid = { x: xDown + envW * 0.3, y: yDown + phk * 0.06, s: 1, r: 5 };
  // Open, the polaroid hangs off the letter's right edge, level with its middle, turned a little clockwise (Dvija's marked spot, 21 Dec).
  const polOut = { x: Math.min(cx + pw * 0.557, win.w - polW * 0.62 - 12), y: cy, s: 1, r: 9 };
  const pu = clamp((u - 0.15) / 0.75);
  const from2 = u > 0 ? polMid : polIn;
  const to2 = u > 0 ? polOut : polMid;
  const pt = u > 0 ? pu : clamp(pull / 0.9);
  const pol = { x: lerp(from2.x, to2.x, pt), y: lerp(from2.y, to2.y, pt), s: lerp(from2.s, to2.s, pt), r: lerp(from2.r, to2.r, pt) };
  const polInEnvelope = u === 0 && pull < 0.9;

  // The fold: the top panel opens first, then the bottom.
  const fa = clamp(u / 0.5);
  const fc = clamp((u - 0.5) / 0.5);

  const letter = (container: "env" | "stage") => {
    const x = container === "env" ? lx - envLeft : lx;
    const y = container === "env" ? ly - envTop : ly;
    return (
      <div
        className="lt-letter"
        data-phase={phase}
        data-cursor-keep
        role="button"
        tabIndex={phase === "open" || phase === "out" ? 0 : -1}
        aria-label={phase === "open" ? "Pull the letter out of the envelope" : phase === "out" ? "Unfold the letter" : "The letter"}
        style={{ width: pw, height: ph, transform: `translate(${x - pw / 2}px, ${y - ph / 2}px) rotate(${u > 0 ? lerp(-2.5, 0, u) : -2.5 * pull}deg) scale(${ls}, ${ls * lerp(syFold, 1, u)})`, ["--pw" as string]: `${pw}px` } as CSSProperties}
        onPointerDown={letterDown}
        onPointerMove={letterMove}
        onPointerUp={letterUp}
        onPointerCancel={letterUp}
        onKeyDown={letterKey}
        onClick={(e) => {
          // The coffee chat link opens the chat on the desk rather than loading a page.
          const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-chat]");
          if (!a) return;
          e.preventDefault();
          dispatch({ type: "openChat" });
        }}
      >
        <div className="lt-panel lt-pa" style={{ zIndex: fa < 0.5 ? 3 : 1, transform: `rotateX(${-180 * (1 - fa)}deg) translateZ(${-(1 - fa) * 1.2}px)` }}>
          <Panel i={0} stamps={printSurface("l0", "lt-pf-paper")} />
        </div>
        <div className="lt-panel lt-pb">
          <Panel i={1} stamps={printSurface("l1", "lt-pf-paper")} />
        </div>
        <div className="lt-panel lt-pc" style={{ zIndex: fc < 0.5 ? 2 : 0, transform: `rotateX(${180 * (1 - fc)}deg) translateZ(${-(1 - fc) * 0.6}px)` }}>
          <Panel i={2} stamps={printSurface("l2", "lt-pf-paper")} />
        </div>
      </div>
    );
  };

  const polaroid = (container: "env" | "stage") => {
    polTurn.current = pol.r;
    const x = container === "env" ? pol.x - envLeft : pol.x;
    const y = container === "env" ? pol.y - envTop : pol.y;
    return (
      <div
        className="lt-polaroid"
        style={{ width: polW, height: polH, transform: `translate(${x - polW / 2}px, ${y - polH / 2}px) rotate(${pol.r}deg) scale(${pol.s})` }}
      >
        <img src="/assets/about/polaroid.png" alt="Dvija" draggable={false} />
        {/* It takes stamps too, once it hangs beside the open letter (Dvija, 21 Dec). */}
        {container === "stage" ? printSurface("pol", "lt-pf-pol") : null}
      </div>
    );
  };

  const hint =
    phase === "open" && pull < 0.05 ? "Drag the letter up to take it out" : null;

  return (
    <div
      className="lt-root"
      data-holding={holding ? "" : undefined}
      onPointerMove={(e) => {
        if (holding && !pressRef.current) moveHand(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        stampUp();
        soakEnd();
      }}
    >
      <StickerStyles />
      <div
        className="lt-scrim"
        data-blocks-scene
        style={{ opacity: Math.min(arrive, 1 - fade) }}
        /* Only the × closes the letter (Dvija, 21 Dec): the backdrop neither closes it nor drops the stamp, so no close cursor here. */
      />

      {/* The envelope */}
      <div className="lt-tuck" style={{ clipPath: tuckClip }}>
      <div
        className="lt-envwrap"
        data-cursor-keep
        data-blocks-scene
        style={{
          width: envW,
          height: envH,
          // The turn over: squeezed to nothing across its width and back, a little bigger mid-turn as if lifted.
          transform: `translate(${envX - envW / 2}px, ${envY - envH / 2 - tug * envH * 0.03}px) rotate(${envR}deg) scale(${envS * (1 + 0.06 * Math.sin(Math.PI * spin))}) scaleX(${Math.max(0.001, Math.abs(Math.cos(Math.PI * spin)))})`,
          opacity: 1 - clamp((u - 0.55) / 0.4),
          ["--ew" as string]: `${envW}px`,
        } as CSSProperties}
      >
        <Envelope
          flap={flap}
          front={spin > 0.5}
          inside={
            <>
              {inEnvelope ? letter("env") : null}
              {polInEnvelope ? polaroid("env") : null}
              {burst0
                ? null
                : inside.map((h) => {
                    const w = h.w * frame.scale;
                    return (
                      <span key={h.kind.id} className="lt-waiting" style={{ width: w, height: w * aspectOf(h.kind), transform: `translate(${h.fx * envW - w / 2}px, ${h.fy * envH - (w * aspectOf(h.kind)) / 2}px) rotate(${h.r}deg)` }}>
                        <StickerFace kind={h.kind} theme={theme} />
                      </span>
                    );
                  })}
            </>
          }
          face={printSurface("env", "lt-pf-env")}
          flapFace={printSurface("flap", "lt-pf-flap")}
        />
      </div>
      </div>

      {/* The letter once out of the envelope, and the polaroid once it slides out */}
      {!inEnvelope ? <div className="lt-stage" style={{ zIndex: lift ? 4 : 2 }}>{letter("stage")}</div> : null}
      {!polInEnvelope ? <div className="lt-polstage">{polaroid("stage")}</div> : null}

      {hint ? (
        <p className="lt-hint" style={{ left: E.x, top: phase === "open" ? envTop + envH + 26 : yOut - (ph * k) / 2 - 30 }}>
          {hint}
        </p>
      ) : null}

      {/* The stamper tray: the ink pad and the two hand stamps */}
      <div
        className="lt-tray"
        data-cursor-keep
        data-blocks-scene
        style={{
          // One place for the whole visit (Dvija, 21 Dec): centred up and down, in the space left of the open letter, the same with the
          // envelope and once the letter is open.
          left: Math.max(12, (cx - pw / 2 - (padW + 20)) / 2),
          top: cy,
          width: padW + 20,
          ["--padw" as string]: `${padW}px`,
          transform: `translate(${-(1 - tray) * 70}vw, -50%)`,
          opacity: tray,
        } as CSSProperties}
        aria-label="Stamps"
      >
        <div className="lt-pad" data-soak={soaking || undefined} style={{ ["--ink" as string]: padInk } as CSSProperties} onPointerDown={soakStart} onPointerUp={soakEnd} onPointerEnter={() => setOverPad(true)} onPointerLeave={() => { soakEnd(); setOverPad(false); }} role="button" aria-label="Ink pad: hold a stamp on it to ink it">
          {overPad ? (
            <div className="lt-bubbles" aria-hidden key={padTips[0]}>
              {padTips.map((t, i) => (
                <span key={t} className="lt-bubble" style={{ ["--d" as string]: `${i * 140}ms` } as CSSProperties}>{t}</span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="lt-stamps" data-empty={holding ? "" : undefined} onPointerEnter={() => setOverHolder(true)} onPointerLeave={() => setOverHolder(false)}>
          {arts.map((art) => (
            <button key={art.id} type="button" className="lt-stampslot" aria-pressed={holding === art.id} aria-label={`${art.name} stamp`} onClick={(e) => pickUp(art.id, e)}>
              <span style={{ visibility: holding === art.id ? "hidden" : "visible" }}>
                <StampBlock art={art} ink={stampInk ?? padInk} level={stampInk ? level : 0} />
              </span>
            </button>
          ))}
{overHolder ? (
            <div className="lt-bubbles" aria-hidden key={holderTips[0]}>
              {holderTips.map((t, i) => (
                <span key={t} className="lt-bubble" style={{ ["--d" as string]: `${i * 140}ms` } as CSSProperties}>{t}</span>
              ))}
            </div>
          ) : null}
        </div>
        {/* Read out for screen readers; on screen the tips are chat bubbles by the pointer (Dvija, 21 Dec). */}
        <p className="lt-sr" aria-live="polite">{tips.join(". ")}</p>
      </div>


      {/* The stamp in hand, following the pointer */}
      {held ? (
        <div ref={handRef} className="lt-hand" data-down={press > 0 || soaking || undefined} style={{ ["--hand" as string]: `${printCss(envW) * 1.25}px` } as CSSProperties}>
          <StampBlock art={held} press={soaking ? 1 : press} ink={ink} level={level} />
        </div>
      ) : null}

      {/* The stickers bursting out, and where they have landed (each fades away a few seconds after it lands) */}
      <div className="lt-flyers" aria-hidden style={{ opacity: 1 - fade }}>
        {flyers.map((f) => (
          <FlyingSticker key={f.uid} f={f} frame={frame} theme={theme} onSettle={settle} />
        ))}
      </div>

      <CloseX label="Put the letter away" glass="clear" onClick={() => void close()} />
    </div>
  );
}

/** One sticker of the burst: out of the front of the letter, flipping like confetti, onto bare desk; or, a confetti one, gone midway. */
function FlyingSticker({ f, frame, theme, onSettle }: { f: Flyer; frame: ViewProps["frame"]; theme: "light" | "dark"; onSettle: (f: Flyer) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const w = f.w * frame.scale;
  const h = w * aspectOf(f.kind);
  const tx = frame.ox + f.to.x * frame.scale - w / 2;
  const ty = frame.oy + f.to.y * frame.scale - h / 2;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) {
      onSettle(f);
      return;
    }
    const sx = f.from.x - w / 2, sy = f.from.y - h / 2;
    // Confetti, not a toss (Dvija, 21 Dec): it pops out of the front of the letter, up and outward, flipping over and over like a
    // scrap of paper as it falls, and slaps down flat where it lands.
    const peak = Math.min(sy, ty) - 140 - Math.random() * 160;
    const out = lerp(sx, tx, 0.35) + (tx - sx) * 0.15;
    const spin = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 260);
    const flips = 2 + Math.floor(Math.random() * 2); // whole turns, so it lands face up
    const axis = Math.random() < 0.5 ? "rotateY" : "rotateX";
    const at = (x: number, y: number, r: number, flip: number, sc: number) =>
      `translate(${x}px, ${y}px) perspective(700px) rotate(${r}deg) ${axis}(${flip}deg) scale(${sc})`;
    const anim = el.animate(
      [
        { transform: at(sx, sy, f.r - spin, 0, 0.2), opacity: 0 },
        { transform: at(lerp(sx, out, 0.5), lerp(sy, peak, 0.7), f.r - spin * 0.8, 120, 1.1), opacity: 1, offset: 0.14 },
        { transform: at(out, peak, f.r - spin * 0.55, 360 * flips * 0.4, 1.15), offset: 0.34 },
        { transform: at(lerp(out, tx, 0.5), lerp(peak, ty, 0.45), f.r - spin * 0.3, 360 * flips * 0.7, 1.1), offset: 0.6 },
        { transform: at(tx, ty - 10, f.r - spin * 0.06, 360 * flips * 0.95, 1.06), offset: 0.86 },
        { transform: at(tx, ty, f.r, 360 * flips, 0.97), offset: 0.94 },
        { transform: at(tx, ty, f.r, 360 * flips, 1), opacity: 1 },
      ].map((k, i, all) => (f.ghost && i >= 3 ? { ...k, opacity: Math.max(0, 1 - (i - 2) / (all.length - 3)) } : k)),
      { duration: 1500 + Math.random() * 400, delay: f.delay, easing: "cubic-bezier(0.25, 0.6, 0.35, 1)", fill: "both" },
    );
    let fadeOut: Animation | null = null;
    let vanish: Animation | null = null;
    anim.onfinish = () => {
      if (f.ghost) return onSettle(f);
      // The moment it drops it starts going dark (Dvija, 21 Dec), down to the shade the desk has under the letter's dimmed light, and
      // the desk layer takes it over from there.
      const dim = theme === "dark" ? 0.38 : 0.56;
      fadeOut = el.animate([{ filter: "brightness(1)" }, { filter: `brightness(${dim})` }], { duration: 650, easing: "ease-out", fill: "forwards" });
      // Then, after its few seconds, it fades away completely.
      vanish = el.animate([{ opacity: 1 }, { opacity: 0, transform: `translate(${tx}px, ${ty}px) rotate(${f.r}deg) scale(0.94)` }], { duration: 900, delay: 650 + (f.gone ?? 4000), easing: "ease-in", fill: "forwards" });
      vanish.onfinish = () => onSettle(f);
    };
    return () => {
      anim.cancel();
      fadeOut?.cancel();
      vanish?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={ref} className="lt-fly" style={{ width: w, height: h, transform: `translate(${tx}px, ${ty}px) rotate(${f.r}deg)` }}>
      <StickerFace kind={f.kind} theme={theme} glint />
    </div>
  );
}
