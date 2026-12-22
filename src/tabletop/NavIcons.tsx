import { useId, type ReactNode } from "react";
import type { NavKey } from "./DeskChrome.tsx";

/**
 * The nav's item icons (Dvija, 18 Dec): solid fills with soft corners, in the nav's text colour so they follow the theme; one part of
 * each is the accent, and the accent only shows on the selected item (a softer mix of its colour and the pill's, set in deskChrome.css
 * as --nav-accent). Unselected, every icon is one flat colour. Drawn after Dvija's references, kept to one family: 20 x 20 box,
 * rounded corners, a small gap where two parts meet.
 *   Cases: a closed folder, open (a sheet showing) while the cases or a project spread is open.  Play: simple shapes.
 *   Essay: a pen.  About: a smiling face.  CV: a page with lines.  Contact: two chat bubbles.
 */

/** A part that is the plain colour normally and the accent when selected. */
const ACCENT_OR_BASE = "var(--nav-accent, currentColor)";
/** A part that only exists when selected (seen through a cut-out, or tucked inside). */
const ACCENT_ONLY = "var(--nav-accent, transparent)";

/** Soft corners on every solid part: a thin stroke in its own fill, rounded where it turns. */
const soft = { strokeWidth: 0.9, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

function Part({ d, fill, rule, turn }: { d: string; fill: string; rule?: "evenodd"; turn?: string }) {
  return <path d={d} fill={fill} stroke={fill} fillRule={rule} clipRule={rule} transform={turn} {...soft} />;
}

// Cases, outlined after Dvija's two references. Closed: the back with its tab at the top left, a sheet showing over the front's lower
// left, and the front stepping up to its own raised edge on the right. Open: the back and its tab, a sheet, and the front tipped forward.
const FOLDER_BACK = "M1.8 3.8c0-.9.7-1.6 1.6-1.6h3.4c.5 0 .9.2 1.2.5l.9.9c.3.3.7.5 1.2.5h6.5c.9 0 1.6.7 1.6 1.6v9.2c0 .9-.7 1.6-1.6 1.6H3.4c-.9 0-1.6-.7-1.6-1.6V3.8Z";
const FOLDER_SHEET = "M4 5.4h12c.4 0 .8.4.8.8V10H3.2V6.2c0-.4.4-.8.8-.8Z";
const FOLDER_FRONT = "M1.8 10.8c0-.9.7-1.6 1.6-1.6h6.2c.6 0 1.1-.3 1.4-.8l.5-.8c.3-.5.8-.8 1.4-.8h3.7c.9 0 1.6.7 1.6 1.6v7c0 .9-.7 1.6-1.6 1.6H3.4c-.9 0-1.6-.7-1.6-1.6v-4.6Z";
const FOLDER_BACK_OPEN = "M1.8 4.4c0-.9.7-1.6 1.6-1.6h3.4c.5 0 .9.2 1.2.5l1.1 1.1c.3.3.7.5 1.2.5h5.4c.9 0 1.6.7 1.6 1.6V9H5L1.8 17V4.4Z";
const FOLDER_SHEET_OPEN = "M4.6 5.6h9.6c.5 0 .9.4.9.9V9H3.7V6.5c0-.5.4-.9.9-.9Z";
const FOLDER_FRONT_OPEN = "M5.6 8.2h12.2c.8 0 1.3.8 1 1.5l-2.6 6.6c-.2.5-.7.8-1.2.8H2.6c-.6 0-1-.6-.8-1.2l2.6-6.9c.2-.5.7-.8 1.2-.8Z";

// Play: a triangle, a square and a circle, each clear of the others and the first two turned a little, so they read as three shapes.
const SHAPE_TRIANGLE = "M6 1.8 9.3 7.5H2.7Z";
const TURN_TRIANGLE = "rotate(-10 6 5.6)";
const SHAPE_SQUARE = "M3.5 11.4h5.6V17H3.5Z";
const TURN_SQUARE = "rotate(12 6.3 14.2)";
const SHAPE_CIRCLE = "M14.8 6.9a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6Z";

// Essay: a pen lying corner to corner, nib at the bottom left.
const PEN_NIB = "M2.6 17.4 3.9 13l3.1 3.1-4.4 1.3Z";
const PEN_BODY = "M4.4 12.5 11.2 5.7l3.1 3.1-6.8 6.8-3.1-3.1Z";
const PEN_CAP = "M11.7 5.2 14.5 2.4a2.2 2.2 0 0 1 3.1 3.1l-2.8 2.8-3.1-3.1Z";

// About: a face, its eyes and smile cut out.
const FACE = "M10 2.4a7.6 7.6 0 1 1 0 15.2 7.6 7.6 0 0 1 0-15.2Z";
const FACE_FEATURES =
  "M5.7 7.7a1.55 1.55 0 1 0 3.1 0 1.55 1.55 0 1 0-3.1 0ZM11.2 7.7a1.55 1.55 0 1 0 3.1 0 1.55 1.55 0 1 0-3.1 0ZM6.6 11.3c.8 1.5 2 2.3 3.4 2.3s2.6-.8 3.4-2.3c.2-.4-.1-.8-.5-.7-1 .3-1.9.4-2.9.4s-1.9-.1-2.9-.4c-.4-.1-.7.3-.5.7Z";

// CV: a page with a turned corner, its lines cut out.
const PAGE = "M5.5 2.2H11v3.4c0 .8.6 1.4 1.4 1.4h3.4v9.3c0 .8-.6 1.4-1.4 1.4H5.5c-.8 0-1.4-.6-1.4-1.4V3.6c0-.8.6-1.4 1.4-1.4Z";
const PAGE_CORNER = "M12.3 2.5l3.2 3.2h-2.6c-.4 0-.6-.3-.6-.6V2.5Z";
const PAGE_LINES =
  "M7 9.1h6a.9.9 0 0 1 0 1.8H7a.9.9 0 0 1 0-1.8ZM7 12.3h6a.9.9 0 0 1 0 1.8H7a.9.9 0 0 1 0-1.8ZM7 5.9h2.3a.9.9 0 0 1 0 1.8H7a.9.9 0 0 1 0-1.8Z";

// Contact: two bubbles, the back one kept clear of the front by a gap.
const BUBBLE_FRONT = "M8 5.6a5.4 5.4 0 1 1-2.8 10l-2.2.7c-.4.1-.7-.2-.6-.6l.7-2.2A5.4 5.4 0 0 1 8 5.6Z";
const BUBBLE_BACK = "M12.7 2.8a5 5 0 0 1 4.3 7.5l.6 1.9c.1.4-.2.7-.6.6l-1.9-.6a5 5 0 1 1-2.4-9.4Z";

/** Draws `under` with a gap cut round each shape in `cut`, so stacked parts of one colour still read apart. */
function Gapped({ id, cut, children }: { id: string; cut: string[]; children: ReactNode }) {
  return (
    <>
      {/* The mask is a shape, not a seen colour. */}
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="20" height="20">
        <rect width="20" height="20" fill="#fff" />
        {cut.map((d) => (
          <path key={d} d={d} fill="#000" stroke="#000" strokeWidth="2.6" strokeLinejoin="round" />
        ))}
      </mask>
      <g mask={`url(#${id})`}>{children}</g>
    </>
  );
}

export default function NavIcon({ k, open = false }: { k: NavKey; open?: boolean }) {
  const gap = useId();
  return (
    <svg className="dc-nav-icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      {k === "work" ? (
        open ? (
          <>
            <Gapped id={`${gap}b`} cut={[FOLDER_SHEET_OPEN, FOLDER_FRONT_OPEN]}>
              <Part d={FOLDER_BACK_OPEN} fill={ACCENT_OR_BASE} />
            </Gapped>
            <Gapped id={`${gap}s`} cut={[FOLDER_FRONT_OPEN]}>
              <Part d={FOLDER_SHEET_OPEN} fill="currentColor" />
            </Gapped>
            <Part d={FOLDER_FRONT_OPEN} fill="currentColor" />
          </>
        ) : (
          <>
            <Gapped id={`${gap}b`} cut={[FOLDER_SHEET, FOLDER_FRONT]}>
              <Part d={FOLDER_BACK} fill={ACCENT_OR_BASE} />
            </Gapped>
            <Gapped id={`${gap}s`} cut={[FOLDER_FRONT]}>
              <Part d={FOLDER_SHEET} fill="currentColor" />
            </Gapped>
            <Part d={FOLDER_FRONT} fill="currentColor" />
          </>
        )
      ) : k === "playground" ? (
        <>
          <Part d={SHAPE_TRIANGLE} fill={ACCENT_OR_BASE} turn={TURN_TRIANGLE} />
          <Part d={SHAPE_SQUARE} fill="currentColor" turn={TURN_SQUARE} />
          <Part d={SHAPE_CIRCLE} fill="currentColor" />
        </>
      ) : k === "writing" ? (
        <>
          <Part d={PEN_NIB} fill={ACCENT_OR_BASE} />
          <Part d={PEN_BODY} fill="currentColor" />
          <Part d={PEN_CAP} fill="currentColor" />
        </>
      ) : k === "about" ? (
        <>
          <path d={FACE_FEATURES} fill={ACCENT_ONLY} />
          <Part d={`${FACE}${FACE_FEATURES}`} fill="currentColor" rule="evenodd" />
        </>
      ) : k === "resume" ? (
        <>
          <path d={PAGE_LINES} fill={ACCENT_ONLY} />
          <Part d={`${PAGE}${PAGE_LINES}`} fill="currentColor" rule="evenodd" />
          <Part d={PAGE_CORNER} fill="currentColor" />
        </>
      ) : (
        <>
          <Gapped id={gap} cut={[BUBBLE_FRONT]}>
            <Part d={BUBBLE_BACK} fill={ACCENT_OR_BASE} />
          </Gapped>
          <Part d={BUBBLE_FRONT} fill="currentColor" />
        </>
      )}
    </svg>
  );
}
