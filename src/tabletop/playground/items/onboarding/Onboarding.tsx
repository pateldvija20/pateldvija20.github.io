import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { ARTS, HEADLINES } from "./screens";
import "./onboarding.css";

/**
 * Cohort onboarding (Dvija, 20 Dec): the Figma welcome screens rebuilt as a working onboarding. The picture and headline change
 * between four screens; the dots, sign-in buttons and email link stay put. <OnboardingFlow> plays through on its own and takes
 * swipes, drags, dot clicks and arrow keys; <OnboardingScreen> holds one screen and replays its entrance on a loop.
 */

const A = "/assets/playground/onboarding";
const W = 375;
/** How long each screen stays before the flow moves on; the active dot fills over this time. */
export const DWELL = 2000;

function Dots({ active, dwell, onPick, run }: { active: number; dwell: number; onPick?: (i: number) => void; run: number }) {
  return (
    <div className="ob-dots" role={onPick ? "tablist" : undefined}>
      {HEADLINES.map((h, i) => (
        <button
          key={i}
          type="button"
          className={`ob-dot${i === active ? " on" : ""}`}
          aria-label={`Screen ${i + 1}: ${h}`}
          aria-selected={i === active}
          role={onPick ? "tab" : undefined}
          tabIndex={onPick ? 0 : -1}
          onClick={() => onPick?.(i)}
        >
          {i === active && <span key={run} className="ob-dot-fill" style={{ animationDuration: `${dwell}ms` }} />}
        </button>
      ))}
    </div>
  );
}

function SignIn() {
  return (
    <div className="ob-signin">
      <div className="ob-sso">
        <button type="button" className="ob-btn ob-btn-apple">
          <img src={`${A}/apple.svg`} alt="" width={24} height={24} />
          Apple
        </button>
        <button type="button" className="ob-btn ob-btn-google">
          <img src={`${A}/google.svg`} alt="" width={24} height={24} />
          Google
        </button>
      </div>
      <div className="ob-or">
        <span />
        Or
        <span />
      </div>
      <button type="button" className="ob-email">
        Continue with email
      </button>
    </div>
  );
}

/** Scales the 375 × 812 screen to the width it is given. */
function useFit() {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setK(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, k };
}

/** One screen on a loop: its entrance plays, holds, and plays again. */
export function OnboardingScreen({ index, hold = 10400 }: { index: number; hold?: number }) {
  const { ref, k } = useFit();
  const [on, setOn] = useState(true);
  const [run, setRun] = useState(0);
  useEffect(() => {
    // Off for a beat, then on again: the class change restarts every entrance animation.
    const t = setTimeout(
      () => {
        if (on) setOn(false);
        else {
          setOn(true);
          setRun((r) => r + 1);
        }
      },
      on ? hold : 60,
    );
    return () => clearTimeout(t);
  }, [on, hold]);
  const Art = ARTS[index];
  return (
    <div ref={ref} className="ob-fit">
      <div className="ob" style={{ transform: `scale(${k})` }}>
        <div className={`ob-art-layer is-${on ? "on" : "off"}`}>
          <Art on={on} />
        </div>
        <div className="ob-heads">
          <p className={`ob-head${on ? " on" : ""}`}>{HEADLINES[index]}</p>
        </div>
        <Dots active={index} dwell={hold} run={run} />
        <SignIn />
      </div>
    </div>
  );
}

/** The whole onboarding: auto-plays, and the visitor can swipe, drag, click a dot or use the arrow keys. */
export default function OnboardingFlow() {
  const { ref, k } = useFit();
  const [idx, setIdx] = useState(0);
  const [run, setRun] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; id: number } | null>(null);
  const n = HEADLINES.length;

  const go = useCallback(
    (to: number) => {
      setIdx(((to % n) + n) % n);
      setRun((r) => r + 1);
    },
    [n],
  );

  // Auto-advance; any change of screen (or a drag) restarts the clock.
  useEffect(() => {
    if (drag !== null) return;
    const t = setTimeout(() => go(idx + 1), DWELL);
    return () => clearTimeout(t);
  }, [idx, run, drag, go]);

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    start.current = { x: e.clientX, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag(0);
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    let dx = (e.clientX - start.current.x) / k;
    // Rubber band past the first and last screen.
    if ((idx === 0 && dx > 0) || (idx === n - 1 && dx < 0)) dx *= 0.3;
    setDrag(dx);
  };
  const onUp = () => {
    const dx = drag ?? 0;
    start.current = null;
    setDrag(null);
    if (dx < -60 && idx < n - 1) go(idx + 1);
    else if (dx > 60 && idx > 0) go(idx - 1);
    else setRun((r) => r + 1);
  };

  return (
    <div ref={ref} className="ob-fit">
      <div
        className="ob"
        style={{ transform: `scale(${k})` }}
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label="Cohort onboarding"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(Math.min(idx + 1, n - 1));
          if (e.key === "ArrowLeft") go(Math.max(idx - 1, 0));
        }}
      >
        <div className="ob-swipe" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div
            className={`ob-track${drag !== null ? " dragging" : ""}`}
            style={{ transform: `translateX(${-idx * W + (drag ?? 0)}px)` }}
          >
            {ARTS.map((Art, i) => (
              <div key={i} className={`ob-art-layer is-${i === idx ? "on" : "off"}`} style={{ left: i * W }} aria-hidden={i !== idx}>
                <Art on={i === idx} />
              </div>
            ))}
          </div>
          <div className="ob-heads" aria-live="polite">
            {HEADLINES.map((h, i) => (
              <p key={i} className={`ob-head${i === idx ? " on" : ""}`} aria-hidden={i !== idx}>
                {h}
              </p>
            ))}
          </div>
        </div>
        <Dots active={idx} dwell={drag !== null ? 1e9 : DWELL} run={run} onPick={go} />
        <SignIn />
      </div>
    </div>
  );
}
