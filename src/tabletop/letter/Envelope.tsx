import type { CSSProperties, ReactNode } from "react";
import { LETTER_SUB, LETTER_TO } from "./letterCopy.ts";

/**
 * The maroon envelope (Dvija, 21 Dec): translucent, frosted like glassine (her Hong Kong envelope photo), so what is inside shows
 * faintly through it. Shapes from the wireframe (Figma 193:34460, "05 · Letter"): a 575 x 350 body, a pocket whose top dips in a V, and a
 * flap hinged at the top that swings up and over when it opens. Words in DM Mono, off-white from the white ramp.
 *
 * `inside` is drawn between the back and the pocket (the letter and polaroid in it); `face` over the pocket (the stamp prints).
 * `flap` 0 is shut, 1 fully open; past halfway it is behind everything, as an open flap stands behind the letter.
 */
// Longer and lower than the wireframe's 575 x 350, the blue box Dvija drew (21 Dec). The drawings stretch to it.
export const ENV_ASPECT = 0.75; // 4 wide to 3 tall (Dvija, 21 Dec)
/** A panel of the trifold letter, height to width: an 8.5 x 11 sheet folded in three. */
export const LETTER_PANEL = 11 / 8.5 / 3;
/**
 * Where the folded letter sits in the envelope, as fractions of it: the same on the desk and in the middle of the screen. It nearly
 * fills it, as Dvija marked (21 Dec), so folded it is taller than a sheet in thirds would be; it takes its true shape as it unfolds.
 */
export const LETTER_FOLD = { w: 0.935, top: 0.032, h: 0.934 };

// The pocket's three folded-in shapes (Dvija, 21 Dec): each tip and corner is one smooth curve that runs on from the straight edges.
// They overlap with no gaps: the sides start at the top corners, under the shut flap's edge, and meet the bottom at its corners; the
// bottom's top runs high enough that its curved corners tuck under the sides and the shut flap.
const SIDE_L = "M0 0 L214 128 C250 150 258 170 236 188 L0 350 Z";
const SIDE_R = "M575 0 L361 128 C325 150 317 170 339 188 L575 350 Z";
const BOTTOM = "M0 350 L180 202 C204 182 212 150 244 150 H331 C363 150 371 182 395 202 L575 350 Z";
const FLAP = "M0 0 H575 L310 176 Q287.5 190 265 176 Z";
const open = (d: string) => d.replace(/ Z$/, "");
/** The same shapes as a mask, so the frosting and the prints follow the curves (a CSS polygon left corners there). */
const maskOf = (w: number, h: number, ...ds: string[]) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${ds.map((d) => `<path d='${d}'/>`).join("")}</svg>`)}")`;
const POCKET_MASK = maskOf(575, 350, SIDE_L, SIDE_R, BOTTOM);
const FLAP_MASK = maskOf(575, 190, FLAP);

export default function Envelope({ flap = 0, inside, face, flapFace, label = false, front = false }: { flap?: number; inside?: ReactNode; face?: ReactNode; flapFace?: ReactNode; label?: boolean; front?: boolean }) {
  // Turned over (Dvija, 22 Dec: it flips as it is put back, and lies front up on the desk): the plain side, no flap or pocket. One sheet
  // of glassine over what is inside, so the letter and polaroid show through it, mirrored as they would be.
  if (front)
    return (
      <div className="lt-env lt-env-front">
        <div className="lt-back">
          <svg viewBox="0 0 575 350" preserveAspectRatio="none" aria-hidden>
            <rect className="lt-fill-back" x="0.5" y="0.5" width="574" height="349" rx="6" />
          </svg>
        </div>
        <div className="lt-inside lt-inside-mirror">{inside}</div>
        <div className="lt-cover">
          <div className="lt-frost" />
          <svg viewBox="0 0 575 350" preserveAspectRatio="none" aria-hidden>
            <rect className="lt-fill-cover" x="0.5" y="0.5" width="574" height="349" rx="6" />
          </svg>
        </div>
      </div>
    );
  const behind = flap > 0.5;
  const flapEl = (
    <div className="lt-flap" style={{ transform: `rotateX(${flap * 178}deg)`, zIndex: behind ? 0 : 6 }}>
      <div className="lt-frost lt-flap-frost" />
      <svg viewBox="0 0 575 190" preserveAspectRatio="none" aria-hidden>
        <path className="lt-fill-flap" d={FLAP} />
        <path className="lt-edge" d="M0 0 L265 176 Q287.5 190 310 176 L575 0" />
      </svg>
      {/* The flap's inside, which faces up once it is open: it takes stamps too (Dvija, 21 Dec). */}
      {flapFace ? <div className="lt-flapinner">{flapFace}</div> : null}
    </div>
  );
  return (
    <div className="lt-env" style={{ ["--pocket-mask" as string]: POCKET_MASK, ["--flap-mask" as string]: FLAP_MASK } as CSSProperties}>
      {flapEl}
      <div className="lt-back">
        <div className="lt-frost" />
        <svg viewBox="0 0 575 350" preserveAspectRatio="none" aria-hidden>
          <rect className="lt-fill-back" x="0.5" y="0.5" width="574" height="349" rx="6" />
        </svg>
      </div>
      <div className="lt-inside">{inside}</div>
      <div className="lt-pocket">
        <div className="lt-frost lt-pocket-frost" />
        {/* Figma (05 · Letter) builds it from five shapes: the back, the flap, and these three folded in to make the pocket, a side
            each and the bottom. Each is see-through, so they read darker where they overlap, as glassine does. */}
        <svg viewBox="0 0 575 350" preserveAspectRatio="none" aria-hidden>
          {/* Rounded where they meet (Dvija, 21 Dec): the sides end in soft points, the bottom's top corners are curved. */}
          <path className="lt-fill-side" d={SIDE_L} />
          <path className="lt-fill-side" d={SIDE_R} />
          <path className="lt-fill-bottom" d={BOTTOM} />
          <path className="lt-edge" d={`${open(SIDE_L).replace(/ L0 350$/, "")} ${open(SIDE_R).replace(/ L575 350$/, "")}`} />
          <path className="lt-edge lt-edge-soft" d={open(BOTTOM)} />
        </svg>
        {label ? (
          <div className="lt-label">
            <span className="lt-label-to">{LETTER_TO}</span>
            <span className="lt-label-sub">{LETTER_SUB}</span>
          </div>
        ) : null}
      </div>
      <div className="lt-face">{face}</div>
    </div>
  );
}
