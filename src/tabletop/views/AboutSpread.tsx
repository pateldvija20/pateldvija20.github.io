import { useMemo, type CSSProperties } from "react";
import { BOOK_POSE, spreadDesk } from "../bookPose.ts";
import { spreadRect } from "../deskSpace.ts";
import type { ViewProps } from "../views.ts";
import {
  ABOUT_HEADING,
  ABOUT_INTRO,
  ABOUT_PHOTOS as P,
  HOW_I_WORK,
  OFF_THE_CLOCK,
  WHAT_I_STUDIED,
  WHERE_IVE_BEEN,
  type AboutBlock,
  type AboutPhoto,
} from "./aboutCopy.ts";
import PhoneSheet from "./PhoneSheet.tsx";
import { useNarrow } from "./useNarrow.ts";
import "./aboutSpread.css";

/**
 * The About book, open: the existing About text and photos laid out like the sketch (photos with small captions among text
 * blocks, across both pages), over the 3D pages exactly as WorkSpread is. Below 700 px it is one scrolling column in a PhoneSheet.
 */

function Block({ b }: { b: AboutBlock }) {
  return (
    <section className="ab-block">
      <h3>{b.heading}</h3>
      {b.body.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </section>
  );
}

function Photo({ p, ratio, className }: { p: AboutPhoto; ratio: string; className?: string }) {
  return (
    <figure className={className ? `ab-photo ${className}` : "ab-photo"}>
      <div className="ab-img" style={{ aspectRatio: ratio }}>
        <img src={p.src} alt={p.alt} loading="eager" decoding="sync" draggable={false} />
      </div>
      {p.caption ? <figcaption>{p.caption}</figcaption> : null}
    </figure>
  );
}

export default function AboutSpread({ frame, dispatch }: ViewProps) {
  const narrow = useNarrow();
  const box = useMemo(() => {
    const d = spreadDesk();
    return { d, r: spreadRect(frame, BOOK_POSE, d.w, d.h) };
  }, [frame]);

  if (narrow) {
    return (
      <PhoneSheet label="About" onBack={() => dispatch({ type: "back" })}>
        <div className="ab-col">
          <h2 className="ab-h">{ABOUT_HEADING}</h2>
          <p className="ab-intro">{ABOUT_INTRO}</p>
          <Photo p={P.me} ratio="4 / 5" />
          <Block b={HOW_I_WORK} />
          <Photo p={P.desk} ratio="4 / 3" />
          <Block b={WHERE_IVE_BEEN} />
          <Photo p={P.kayak} ratio="4 / 3" />
          <Block b={WHAT_I_STUDIED} />
          <Photo p={P.grad} ratio="3 / 4" />
          <Block b={OFF_THE_CLOCK} />
          <Photo p={P.wall} ratio="4 / 5" />
          <Photo p={P.stadium} ratio="4 / 3" />
          <Photo p={P.cat} ratio="4 / 5" />
        </div>
      </PhoneSheet>
    );
  }

  const boxStyle: CSSProperties = {
    left: box.r.left,
    top: box.r.top,
    width: box.r.width,
    height: box.r.height,
    transform: `rotate(${box.r.rotDeg}deg)`,
  };
  const innerStyle: CSSProperties = { width: box.d.w, height: box.d.h, transform: `scale(${frame.scale})` };

  return (
    <div className="ab-box" data-blocks-scene style={boxStyle} role="region" aria-label="About">
      <div className="ab-inner" style={innerStyle}>
        <div className="ab-page ab-left">
          <h2 className="ab-h">{ABOUT_HEADING}</h2>
          <p className="ab-intro">{ABOUT_INTRO}</p>
          <div className="ab-row ab-l2">
            <Photo p={P.me} ratio="4 / 5" />
            <div className="ab-stack">
              <Block b={HOW_I_WORK} />
              <Block b={OFF_THE_CLOCK} />
            </div>
          </div>
          <div className="ab-row ab-l3">
            <Photo p={P.desk} ratio="4 / 3" />
            <Photo p={P.kayak} ratio="4 / 3" />
          </div>
        </div>
        <div className="ab-page ab-right">
          <Block b={WHERE_IVE_BEEN} />
          <div className="ab-row ab-r2">
            <Block b={WHAT_I_STUDIED} />
            <Photo p={P.grad} ratio="3 / 4" />
          </div>
          <div className="ab-row ab-r3">
            <Photo p={P.wall} ratio="4 / 3" />
            <Photo p={P.stadium} ratio="4 / 3" />
            <Photo p={P.cat} ratio="4 / 3" />
          </div>
        </div>
      </div>
    </div>
  );
}
