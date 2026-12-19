import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SHADE_W, shadeCss } from "../editorial/editorialShade.ts";
import { paperColor } from "../../paper.ts";
import LeftPage from "./LeftPage.tsx";
import RightPage, { RightColumn } from "./RightPage.tsx";
import { CONTENT, FH, FW, type SpreadSlug } from "./spreadContent.ts";
import "./spread.css";

/** The gutter's shade is drawn for 864 px pages (editorialShade.ts); its band scales with the page. */
export const SHADE_K = FW / 864;

/**
 * A project's two pages, scaled as one unit to the book (as BoeingSpread did). `width` and `height` are the printed pages' size in desk px;
 * `top` is where the pages' top lies in the same box. The Figma artboard (1238.5 x 1601.16) is a little taller than the book's page, so it is
 * centred and the surplus cropped evenly top and bottom. Static: the left page's parts are addressable but nothing here moves yet.
 */
export default function SpreadView({ slug, width, height, top, title, caseUrl, onOpenCase }: { slug: SpreadSlug; width: number; height: number; top: number; title: string; caseUrl: string; onOpenCase: () => void }) {
  const s = width / 2 / FW;
  const pageH = height / s;
  const off: CSSProperties = { top: (pageH - FH) / 2 };
  const band = SHADE_W * SHADE_K;
  return (
    <div className="sp" data-spread={slug} style={{ top, width, height }}>
      <div className="sp-stage" style={{ width: 2 * FW, height: pageH, transform: `scale(${s})` }}>
        <div className="sp-page sp-pl" style={{ left: 0, height: pageH, background: paperColor(slug, "left") }}>
          <div className="sp-art" style={off}>
            <LeftPage slug={slug} />
          </div>
        </div>
        <div className="sp-page sp-pr" style={{ left: FW, height: pageH, background: paperColor(slug, "right") }}>
          <RightPage c={CONTENT[slug]} title={title} caseUrl={caseUrl} onOpenCase={onOpenCase} />
        </div>
        <div className="sp-crease" style={{ left: FW - band, width: band, height: pageH, background: shadeCss(0) }} aria-hidden />
        <div className="sp-crease" style={{ left: FW, width: band, height: pageH, background: shadeCss(1) }} aria-hidden />
      </div>
    </div>
  );
}

/** The phone's sheet: the left page scaled to the width, then the right page's words and buttons in phone sizes. */
export function SpreadSheet({ slug, title, caseUrl, onOpenCase }: { slug: SpreadSlug; title: string; caseUrl: string; onOpenCase: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.3);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setK(el.clientWidth / FW);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="sp-sheet" data-spread={slug}>
      <div ref={box} className="sp-fit" style={{ height: FH * k, background: paperColor(slug, "left") }} aria-hidden>
        <div className="sp-fit-art" style={{ transform: `scale(${k})` }}>
          <LeftPage slug={slug} still />
        </div>
      </div>
      <div className="sp-sheet-text">
        <RightColumn c={CONTENT[slug]} title={title} caseUrl={caseUrl} onOpenCase={onOpenCase} sheet />
      </div>
    </div>
  );
}
