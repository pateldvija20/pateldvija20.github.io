import { useEffect, useRef, useState } from "react";
import { ARTS } from "./screens";
import { DWELL } from "./Onboarding";
import "./onboarding.css";

/**
 * The onboarding's Playground grid card (Dvija, 21 Dec): just the animated pictures, live and sharp at the card's size (the recorded
 * clip blurred when zoomed). It steps through the four screens like the flow, with no headline, dots or sign-in.
 */

const W = 375;
const H = 480;

export default function OnboardingThumb() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setIdx((i) => (i + 1) % ARTS.length), DWELL);
    return () => clearTimeout(t);
  }, [idx]);

  // The picture area fills the card's width and sits in the middle of its height.
  const k = box.w / W;
  const top = (box.h - H * k) / 2;

  return (
    <div ref={ref} className="ob-thumb" aria-hidden>
      {box.w > 0 && (
        <div className="ob" style={{ height: H, transform: `translateY(${top}px) scale(${k})` }}>
          <div className="ob-track" style={{ transform: `translateX(${-idx * W}px)` }}>
            {ARTS.map((Art, i) => (
              <div key={i} className={`ob-art-layer is-${i === idx ? "on" : "off"}`} style={{ left: i * W }}>
                <Art on={i === idx} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
