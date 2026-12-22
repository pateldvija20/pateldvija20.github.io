import { useEffect, useRef, useState } from "react";
import { POSES, SLIDES } from "./hacksvitSlides.ts";
import "./hacksvitThumb.css";

/**
 * HackSVIT's Playground thumbnail (Figma 206:44545, 613 x 865, portrait since 16 Dec): a dark poster with the slogans in grey, the small
 * labels in white, and in the middle a frame (206:44633, 388 x 523) that slides through the project's pictures, one every two seconds, looping. The frame drifts off-centre and tilts
 * on its own, slower clock, out of step with the slides, so the two moves never land together (Dvija, 14 Dec). Everything is sized in `cqw`, so it fits whatever box it is drawn in.
 */
const STEP_MS = 2000;
/** The slide's glide (hacksvitThumb.css, .hs-track); once the clone of the first picture has landed, the track snaps back to the real first. */
const GLIDE_MS = 900;
const L = SLIDES.length;
/**
 * The frame's drift, on its own timer: every other slide, starting just after a slide has landed (each slide glides 0.85 s of its 2 s), and
 * taking 1 s (hacksvitThumb.css .hs-frame), so a drift always runs in the still gap between two slides and never overlaps one.
 */
const DRIFT_MS = 2 * STEP_MS;
const DRIFT_START_MS = 900;
/** The first picture is repeated at the end, so after the last the track keeps sliding forward and only then snaps back, unseen. */
const TRACK = [...SLIDES, SLIDES[0]];
/** The poses (hacksvitSlides.ts) are in cqw of the old 1491-wide box; scaled so the frame drifts as far as it did. */
const POSE_K = 1491 / 613;

export default function HacksvitThumb({ active, onDone }: { active: boolean; onDone?: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const [i, setI] = useState(0);
  const [snap, setSnap] = useState(true);
  const [wrap, setWrap] = useState(false);
  const [p, setP] = useState(0);

  useEffect(() => {
    setP(0);
    if (!active) return;
    let iv = 0;
    const t = window.setTimeout(() => {
      setP((n) => (n + 1) % POSES.length);
      iv = window.setInterval(() => setP((n) => (n + 1) % POSES.length), DRIFT_MS);
    }, DRIFT_START_MS);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, [active]);

  useEffect(() => {
    setSnap(true);
    setWrap(false);
    setI(0);
    if (!active) return;
    const raf = requestAnimationFrame(() => setSnap(false));
    const t = window.setInterval(() => {
      setI((n) => (n >= L ? 1 : n + 1));
    }, STEP_MS);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(t);
    };
  }, [active]);

  // Landed on the clone: jump back to the real first picture with no transition, then give transitions back.
  useEffect(() => {
    if (i !== L) return;
    let raf = 0;
    const t = window.setTimeout(() => {
      setWrap(true);
      setI(0);
      // One full pass of the pictures, back on the first: the carousel may move on now.
      doneRef.current?.();
      raf = requestAnimationFrame(() => requestAnimationFrame(() => setWrap(false)));
    }, GLIDE_MS + 250);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [i]);

  const pose = POSES[p];
  return (
    <div className="hs-thumb" aria-hidden>
      <div className="hs-in" data-snap={snap || undefined} data-wrap={wrap || undefined}>
        <div className="hs-top">
          <p className="hs-big">
            <b>HACK</b> <i className="hs-th">the</i>
            <br />
            <em>FUTURE</em>
          </p>
          <div className="hs-labels">
            <span className="hs-small">36 Hours</span>
            <span className="hs-small">2022</span>
          </div>
        </div>
        <div className="hs-frame" style={{ transform: `translate(${pose.x * POSE_K}cqw, ${pose.y * POSE_K}cqw) rotate(${pose.r}deg)` }}>
          <div className="hs-track" style={{ transform: `translateX(${-i * 100}%)` }}>
            {TRACK.map((s, n) => (
              <div key={n} className="hs-slide">
                <img src={s.src} alt="" draggable={false} style={s.zoom ? { transform: `scale(${s.zoom})`, transformOrigin: s.origin } : undefined} />
              </div>
            ))}
          </div>
        </div>
        <div className="hs-bottom">
          <div className="hs-labels hs-labels-foot">
            <span className="hs-small">HACKSVIT 2022</span>
            <span className="hs-small">Hackathon identity design</span>
          </div>
          <p className="hs-big hs-right">
            <b>CODE</b> <i className="hs-th">the</i>
            <br />
            <em>CHANGE</em>.
          </p>
        </div>
      </div>
    </div>
  );
}
