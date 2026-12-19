/**
 * What the cursor turns into over anything clickable (Dvija, 14 Dec): a soft rounded arrow (corners rounder, 14 Dec), tip up-right, the long edge between the two back
 * corners curved in. The tip sits at 9,3 of the 32 box, which is the hotspot. Colour follows the theme, with an outline in the opposite colour
 * so it reads on any surface: the fill and stroke come from --pointer-fill / --pointer-line in ../EyeCursor.css. One shape, two frames
 * (open, pressed: the press itself is the CSS squish), and a small burst at the tip. Styling and animation live in ../EyeCursor.css.
 */
const ARROW =
  "M5.81 4.18L-4.61 8.02Q-7.8 9.2 -5.4 11.6C-1.6 12.8 0.6 14.8 1.6 17.6Q3.4 20.4 4.44 17.17L7.96 6.23Q9 3 5.81 4.18Z";

const SHAPE = {
  d: ARROW,
  fill: "var(--pointer-fill)",
  stroke: "var(--pointer-line)",
  strokeWidth: 1.6,
  strokeLinejoin: "round",
  // the rounder corners pull the tip in; nudge it back onto the 9,3 hotspot
  transform: "translate(1 -1)",
} as const;

export default function HandCursorArt() {
  return (
    <>
      <svg className="eye-cursor-frame eye-cursor-frame-open" viewBox="0 0 32 32" width="100%" height="100%" fill="none" overflow="visible">
        <path {...SHAPE} />
      </svg>
      <svg className="eye-cursor-frame eye-cursor-frame-pressed" viewBox="0 0 32 32" width="100%" height="100%" fill="none" overflow="visible">
        <path {...SHAPE} />
      </svg>
      <svg className="eye-cursor-burst" viewBox="0 0 32 32" width="100%" height="100%" fill="none" overflow="visible">
        <g stroke="var(--pointer-fill)" strokeWidth="2" strokeLinecap="round">
          <path d="M9 -2.6V-6.4" />
          <path d="M15 3.6H18.8" />
          <path d="M13.2 -1.2L15.9 -3.9" />
          <path d="M14.4 7.4L17.6 8.6" />
        </g>
      </svg>
    </>
  );
}
