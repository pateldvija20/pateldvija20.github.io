import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { SF } from "./worldDots.ts";
import { toPx, type Frame } from "../deskSpace.ts";
import "./standby.css";

/**
 * The desk's clock (Dvija, 15 Dec): a phone standing upright in StandBy, showing a flip clock made from scratch: the hour on one card,
 * AM or PM in its corner, the minutes on a card below, each card split across the middle like a split-flap display. When a number
 * changes, the old one's top half falls forward and the new one's bottom half lands, and the cards flip in when the desk shows.
 * It keeps San Francisco's time. Clicking lifts the phone up big; clicking again, or Esc, puts it back.
 */

const LIFT_MS = 480;
/** One flip, top half falling then bottom half landing. */
const FLIP_MS = 640;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** "10:42", "AM" and the zone's short name ("PST", or "PDT" in summer). */
export function clockParts(d: Date, timeZone: string): { time: string; ampm: string; zone: string } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { time: `${get("hour")}:${get("minute")}`, ampm: get("dayPeriod"), zone: get("timeZoneName") };
}

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t = 0;
    const tick = () => {
      setNow(new Date());
      t = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    t = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    return () => window.clearTimeout(t);
  }, []);
  return now;
}

/** One half of a card: a window onto the full-height number, its top or bottom half. */
function Half({ text, part, className = "" }: { text: string; part: "top" | "bottom"; className?: string }) {
  return (
    <span className={`fc-half fc-${part} ${className}`}>
      <span className="fc-num">{text}</span>
    </span>
  );
}

/**
 * A split-flap card. While it flips, the new number's top half and the old number's bottom half lie still, and two flaps move over
 * them: the old top falls forward to edge-on, then the new bottom swings down from edge-on to rest.
 */
function FlipCard({ value, tag, delay = 0, play }: { value: string; tag?: string; delay?: number; play: number }) {
  const [shown, setShown] = useState(value);
  const [prev, setPrev] = useState(value);
  const [flip, setFlip] = useState(0);
  const last = useRef(value);

  const start = (from: string, to: string) => {
    last.current = to;
    setShown(to);
    if (reduced()) {
      setPrev(to);
      return;
    }
    setPrev(from);
    setFlip((f) => f + 1);
  };

  // A new number flips in.
  useEffect(() => {
    if (value !== last.current) start(last.current, value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // `play` asks for a flip in from a blank card (the desk showing).
  useEffect(() => {
    if (play) start("", last.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  // Settle once the flip is done.
  useEffect(() => {
    if (!flip) return;
    const t = window.setTimeout(() => setPrev(last.current), FLIP_MS + delay + 40);
    return () => window.clearTimeout(t);
  }, [flip, delay]);

  const flipping = prev !== shown;
  return (
    <span className="fc-card" style={{ ["--fc-delay" as string]: `${delay}ms`, ["--fc-ms" as string]: `${FLIP_MS}ms` }}>
      <Half text={shown} part="top" />
      <Half text={flipping ? prev : shown} part="bottom" />
      {flipping ? (
        <span key={flip} className="fc-flaps" aria-hidden>
          <Half text={prev} part="top" className="fc-flap-top" />
          <Half text={shown} part="bottom" className="fc-flap-bottom" />
        </span>
      ) : null}
      <span className="fc-split" aria-hidden />
      {tag ? <span className="fc-tag">{tag}</span> : null}
    </span>
  );
}

/**
 * Where the phone stands on the desk (desk px, its centre), how wide it is there and its turn: upright over the lilac mat's top right,
 * leaning a little to the left (Dvija, 15 Dec: drawn over the desk), its top kept on the desk.
 */
const ON_DESK = { x: 1197, y: 330, w: 278, rot: -10 };
/** Real iPhone proportions, about 2.15 : 1, standing. */
const PHONE_W = 120;
const PHONE_H = 258;

export default function StandbyPhone({ active, frame }: { active: boolean; frame: Frame }) {
  const now = useNow();
  const phone = useRef<HTMLButtonElement>(null);
  const [lifted, setLifted] = useState(false);
  const [lift, setLift] = useState<string>("");
  const [play, setPlay] = useState(0);

  // Put back when the desk UI goes away (a book opens, the résumé, the chat); flip the cards in each time the desk comes back.
  useEffect(() => {
    if (!active) setLifted(false);
    else setPlay((p) => p + 1);
  }, [active]);

  const liftScale = () => {
    const el = phone.current;
    if (!el) return 1;
    return Math.min((window.innerWidth * 0.6) / el.offsetWidth, (window.innerHeight * 0.8) / el.offsetHeight);
  };

  // Lift: move the phone to the middle of the window, scaled up and straightened.
  useLayoutEffect(() => {
    const el = phone.current;
    if (!el) return;
    if (lifted) {
      const r = el.getBoundingClientRect();
      const s = liftScale();
      setLift(`translate(${window.innerWidth / 2 - (r.left + r.width / 2)}px, ${window.innerHeight / 2 - (r.top + r.height / 2)}px) rotate(0deg) scale(${s})`);
    } else setLift("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lifted]);

  useEffect(() => {
    if (!lifted) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setLifted(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [lifted]);

  const c = clockParts(now, SF.zone);
  const [hh, mm] = c.time.split(":");
  const at = toPx(frame, ON_DESK.x, ON_DESK.y);
  const k = (ON_DESK.w * frame.scale) / PHONE_W;
  const label = `San Francisco ${c.time} ${c.ampm}`;
  return (
    <>
      <div className="sb-backdrop" data-on={lifted || undefined} data-blocks-scene={lifted || undefined} onClick={() => setLifted(false)} />
      <button
        ref={phone}
        type="button"
        className="sb-phone"
        data-lifted={lifted || undefined}
        data-shown={active || undefined}
        tabIndex={active ? 0 : -1}
        aria-label={`${label}. ${lifted ? "Put the clock down" : "Pick up the clock"}`}
        aria-pressed={lifted}
        style={{
          left: at.x - PHONE_W / 2,
          top: at.y - PHONE_H / 2,
          transform: lift || `rotate(${ON_DESK.rot}deg) scale(${k})`,
          transition: reduced() ? "none" : `transform ${LIFT_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease`,
        }}
        onClick={() => setLifted((l) => !l)}
        onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && setLifted(false)}
      >
        <span className="sb-screen">
          <time className="fc" dateTime={now.toISOString()} aria-hidden>
            <FlipCard value={hh} tag={c.ampm} play={play} />
            <FlipCard value={mm} delay={140} play={play} />
          </time>
        </span>
      </button>
    </>
  );
}
