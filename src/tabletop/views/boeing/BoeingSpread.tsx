import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SHADE_W, shadeCss } from "../editorial/editorialShade.ts";
import { ARROW_PATH, BANDS, CASE_URL, CROPS, DESCRIPTION, EYEBROW, FRAMES, LENSES, PAGE_H, PAGE_W, SRC, TEXT, TITLE } from "./boeingContent.ts";
import "./boeing.css";
import { WHITE } from "../../shades.ts";

/**
 * The Boeing spread, from the Figma: a blueprint collage on the left page, the title, description and button on the right. Both pages are
 * drawn in the frame's px (864 x 1117 each) and scaled as one unit to the book, the way the Bind Desk editorial is. It is static: no
 * draggable picture and no reflow. The turning leaf carries the same composition (boeingArt.ts).
 */

function Arrow() {
  return (
    <svg aria-hidden viewBox="0 0 12.9999 14.7281" fill="none" preserveAspectRatio="none">
      <path d={ARROW_PATH} fill={WHITE[56]} />
    </svg>
  );
}

function Description() {
  return (
    <p className="bo-desc">
      {DESCRIPTION.map((d, i) => (d.bold ? <strong key={i}>{d.text}</strong> : <span key={i}>{d.text}</span>))}
    </p>
  );
}

/** The case-study button: a plain link to the write-up on LiveWell Collaborative's site, in a new tab. */
function CaseButton({ url, label, title }: { url: string; label: string; title: string }) {
  return (
    <a className="bo-btn" data-blocks-scene href={url} target="_blank" rel="noreferrer" aria-label={`${label} (opens in a new tab): ${title}`}>
      <span>{label}</span>
      <Arrow />
    </a>
  );
}

/** The collage on the blueprint field: the artboard's content (the field and grid are its own background). */
export function LeftArt({ style }: { style?: CSSProperties }) {
  return (
    <div className="bo-art" style={style}>
      {BANDS.map((b) => (
        <img key={b.key} src={SRC[b.key]} alt="" draggable={false} style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
      ))}
      {FRAMES.map((f) => (
        <div key={f.key} className="bo-box" style={{ left: f.x, top: f.y, width: f.w, height: f.h, ["--bw" as string]: `${f.border}px`, ["--bc" as string]: f.color }}>
          <img src={SRC[f.key]} alt="" draggable={false} />
        </div>
      ))}
      {LENSES.map((l) => (
        <div key={l.key} className="bo-lens" style={{ left: l.x, top: l.y, width: l.d, height: l.d }}>
          <img src={SRC[l.key]} alt="" draggable={false} />
        </div>
      ))}
    </div>
  );
}

function RightArt({ url, label, title }: { url: string; label: string; title: string }) {
  return (
    <div className="bo-art">
      {CROPS.map((c) => (
        <div key={c.key} className="bo-box" style={{ left: c.x, top: c.y, width: c.w, height: c.h, ["--bw" as string]: `${c.border}px`, ["--bc" as string]: c.color }}>
          <img src={SRC[c.key]} alt="" draggable={false} />
        </div>
      ))}
      <div className="bo-text">
        <p className="bo-eyebrow">{EYEBROW}</p>
        <h3 className="bo-title" aria-label={TITLE}>
          {TEXT.title.lines.map((l) => (
            <span key={l} aria-hidden>
              {l}
            </span>
          ))}
        </h3>
        <div className="bo-side">
          <Description />
          <CaseButton url={url} label={label} title={title} />
        </div>
      </div>
    </div>
  );
}

/** The two pages. `width` and `height` are the printed pages' size in desk px (as the 3D pages are); `top` where the pages' top lies in the same box. */
export default function BoeingSpread({ width, height, top, title, url, label }: { width: number; height: number; top: number; title: string; url: string; label: string }) {
  const s = width / 2 / PAGE_W;
  const pageH = height / s;
  // The Figma's page is a little taller than the book's: the artboard is centred, so the surplus is cropped evenly top and bottom.
  const off: CSSProperties = { top: (pageH - PAGE_H) / 2 };
  return (
    <div className="bo" style={{ top, width, height }}>
      <div className="bo-stage" style={{ width: 2 * PAGE_W, height: pageH, transform: `scale(${s})` }}>
        <div className="bo-page bo-left" style={{ left: 0, height: pageH }}>
          <LeftArt style={off} />
        </div>
        <div className="bo-page bo-right" style={{ left: PAGE_W, height: pageH }}>
          <div className="bo-art" style={off}>
            <RightArt url={url} label={label} title={title} />
          </div>
        </div>
        <div className="bo-crease" style={{ left: PAGE_W - SHADE_W, width: SHADE_W, height: pageH, background: shadeCss(0) }} aria-hidden />
        <div className="bo-crease" style={{ left: PAGE_W, width: SHADE_W, height: pageH, background: shadeCss(1) }} aria-hidden />
      </div>
    </div>
  );
}

/** The phone's sheet: the left collage scaled to the width, then the right page's words and the button. */
export function BoeingSheet({ title, url, label }: { title: string; url: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.4);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setK(el.clientWidth / PAGE_W);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="bo-sheet">
      <div ref={box} className="bo-fit" style={{ height: PAGE_H * k }} aria-hidden>
        <div className="bo-art" style={{ transform: `scale(${k})`, backgroundColor: "#002f9e", backgroundImage: "none" }}>
          <GridLines />
          <LeftArt />
        </div>
      </div>
      <div className="bo-sheet-text">
        <p className="bo-eyebrow">{EYEBROW}</p>
        <h3 className="bo-title">{TITLE}</h3>
        <div className="bo-side">
          <Description />
          <CaseButton url={url} label={label} title={title} />
        </div>
      </div>
    </div>
  );
}

/** The grid as its own layer, for the sheet (where the artboard's background is the collage's parent). */
function GridLines() {
  return <div className="bo-art bo-grid" aria-hidden />;
}
