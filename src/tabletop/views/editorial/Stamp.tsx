import { useId, type CSSProperties } from "react";
import { STAMP, arcPath, starCentres, starPath } from "./stamp.ts";

/**
 * A worn rubber stamp (decorative): a double ring, two arcs of stars, two rules and the word between them, the inside tilted against the
 * ring. Fine noise cuts specks and patches out of the ink so it never prints solid. Drawn from the same geometry as the page-turn
 * texture's canvas stamp (stamp.ts). `seed` changes the wear. It takes no pointer and is hidden from assistive technology.
 */
export default function Stamp({ word, seed = 1, className, style }: { word: string; seed?: number; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, "");
  const { cx, cy } = STAMP;
  const squeeze = word.length >= STAMP.squeezeFrom;
  return (
    <svg className={className} style={style} width={STAMP.w} height={STAMP.h} viewBox={`0 0 ${STAMP.w} ${STAMP.h}`} aria-hidden focusable="false">
      <defs>
        {/* Wear: fine specks where the noise is low, plus a slow patchy fade. */}
        <filter id={`${id}w`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} result="fine" />
          <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 14 0 -4.2" result="specks" />
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={seed + 7} result="coarse" />
          <feColorMatrix in="coarse" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 7 0 -1.5" result="patches" />
          <feComposite in="specks" in2="patches" operator="arithmetic" k1="0.55" k2="0.55" k3="0.0" k4="0" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${id}w)`} fill={STAMP.ink} stroke={STAMP.ink} strokeLinecap="round">
        <circle cx={cx} cy={cy} r={STAMP.outerR} fill="none" strokeWidth={STAMP.outerW} />
        <circle cx={cx} cy={cy} r={STAMP.innerR} fill="none" strokeWidth={STAMP.innerW} />
        <g transform={`rotate(${STAMP.tilt} ${cx} ${cy})`}>
          {([-1, 1] as const).map((side) => (
            <g key={side}>
              <path d={arcPath(side)} fill="none" strokeWidth={STAMP.arcW} />
              {starCentres(side).map((s, i) => (
                <path key={i} d={starPath(s.x, s.y, STAMP.starR, STAMP.starr)} stroke="none" />
              ))}
            </g>
          ))}
          <line x1={cx - STAMP.ruleHalf} x2={cx + STAMP.ruleHalf} y1={cy - STAMP.ruleY} y2={cy - STAMP.ruleY} strokeWidth={STAMP.ruleW} />
          <line x1={cx - STAMP.ruleHalf} x2={cx + STAMP.ruleHalf} y1={cy + STAMP.ruleY} y2={cy + STAMP.ruleY} strokeWidth={STAMP.ruleW} />
          <text
            x={cx}
            y={cy + STAMP.wordDy}
            textAnchor="middle"
            stroke="none"
            fontFamily={STAMP.family}
            fontWeight={800}
            fontSize={STAMP.fontSize}
            {...(squeeze ? { textLength: STAMP.squeezeTo, lengthAdjust: "spacingAndGlyphs" as const } : {})}
          >
            {word}
          </text>
        </g>
      </g>
    </svg>
  );
}
