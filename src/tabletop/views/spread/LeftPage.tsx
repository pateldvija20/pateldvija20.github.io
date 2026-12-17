import { useEffect, useRef, useState, type CSSProperties } from "react";
import { LeftArt } from "../boeing/BoeingSpread.tsx";
import { PAGE_W as BOEING_W } from "../boeing/boeingContent.ts";
import BillyArt from "./art/BillyArt.tsx";
import BoxArt from "./art/BoxArt.tsx";
import GreeneraArt from "./art/GreeneraArt.tsx";
import useLeftFx from "./useLeftFx.ts";
import { BIND_DESK_PAGE, FH, FW, type SpreadSlug } from "./spreadContent.ts";
// The left pages' own layout (the box, the card, the bottles): loaded here, as the Work index shows these pages with no spread around them.
import "./spread.css";

/**
 * The left pages of the four spreads, each a 1238.5 x 1601.16 frame (spreadContent FW x FH). The same component fills the spread's left
 * page and, scaled down, the Work index's left page (WorkSpread). Greenera, Billy & Buddy and the Bind Desk box are inline SVG so each
 * bottle (data-bottle), coin (data-coin) and the video card (.bd-card) can be addressed; their effects live in useLeftFx.
 */

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Bind Desk's video card: the prototype's loop over its still (card.webp). `still` (the index's small copy) never plays. */
function BindDeskCard({ still }: { still?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const c = BIND_DESK_PAGE.card;
  useEffect(() => {
    const v = ref.current;
    if (!v || still || reduced()) return;
    v.muted = true;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, [still]);
  const style: CSSProperties = { left: (FW - c.w) / 2, top: FH / 2 + c.centreOffset - c.h / 2, width: c.w, height: c.h };
  return (
    <div className="bd-card" style={style}>
      <div className="bd-card-face" style={{ borderRadius: c.r }}>
        <img className="bd-card-img" src={BIND_DESK_PAGE.poster} alt="" draggable={false} />
        {still ? null : (
          <video
            ref={ref}
            className="bd-card-video"
            data-playing={playing || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            onPlaying={() => setPlaying(true)}
            aria-hidden
            tabIndex={-1}
          >
            <source src={`${BIND_DESK_PAGE.video}.webm`} type="video/webm" />
            <source src={`${BIND_DESK_PAGE.video}.mp4`} type="video/mp4" />
          </video>
        )}
        <div className="bd-card-grey" />
      </div>
    </div>
  );
}

function BindDeskLeft({ still }: { still?: boolean }) {
  const b = BIND_DESK_PAGE.box;
  return (
    <>
      <div className="bd-box" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
        <BoxArt layer="back" />
      </div>
      <BindDeskCard still={still} />
      <div className="bd-box" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
        <BoxArt layer="front" />
      </div>
    </>
  );
}

/** Boeing's collage was drawn on an 864 wide frame; it is scaled up to this one. */
function BoeingLeft() {
  const k = FW / BOEING_W;
  return (
    <div className="bo bo-left sp-bo">
      <LeftArt style={{ transform: `scale(${k})`, transformOrigin: "0 0", top: 0 }} />
    </div>
  );
}

/** One project's left page in its own 1238.5 x 1601.16 box. */
export default function LeftPage({ slug, still }: { slug: SpreadSlug; still?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const fxHost = useRef<HTMLDivElement>(null);
  useLeftFx(slug, root, fxHost);
  return (
    <div ref={root} className={`sp-left sp-left-${slug}`} data-left={slug} data-still={still || undefined}>
      {slug === "solace" ? <GreeneraArt /> : null}
      {slug === "billy-and-buddy" ? <BillyArt /> : null}
      {slug === "bind-desk" ? <BindDeskLeft still={still} /> : null}
      {slug === "boeing" ? <BoeingLeft /> : null}
      <div ref={fxHost} className="sp-fx" aria-hidden />
    </div>
  );
}
