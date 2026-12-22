/** Which view the desk is showing, and how URLs and actions move between views. Pure: no React, no three. */
import { rowBySlug } from "./workIndex.ts";
import { externalCaseOf } from "./caseStudy/externalCases.ts";
import { LETTER_IN_BOOK } from "./letter/placement.ts";

export type Section = "work" | "playground" | "writing" | "about";

/**
 * One place the open book can be turned to: a section's own spread. Turning the page goes one step along PAGE_STOPS: Work, Playground,
 * Writing, About. The projects have no spreads of their own any more (Dvija, 12 Dec): the Work spread opens each one in place, as an accordion.
 * `slug` stays in the type for the Work book's pinned row (see DeskView), but a stop never carries one.
 */
export type Stop = { section: Section; slug?: string };

export const PAGE_STOPS: readonly Stop[] = [
  { section: "work" },
  { section: "playground" },
  // Writing comes before About, which is the last spread (Dvija, 16 Dec; it was after About).
  { section: "writing" },
  // The open letter replaces the About spread (Dvija, 21 Dec). With the envelope on the desk (letter/placement.ts) the book has no About
  // spread; with it in the book, About is the spread the envelope lies on.
  ...(LETTER_IN_BOOK ? [{ section: "about" as const }] : []),
];

export const sameStop = (a: Stop, b: Stop) => a.section === b.section && (a.slug ?? "") === (b.slug ?? "");

const stopIndex = (s: Stop) => PAGE_STOPS.findIndex((x) => sameStop(x, s));

/** The stop after `s`, or null at the end (nothing turns past About). */
export function nextStopOf(s: Stop): Stop | null {
  const i = stopIndex(s);
  return i >= 0 ? (PAGE_STOPS[i + 1] ?? null) : null;
}

/** The stop before `s`, or null at the start (nothing turns back before the Work index). */
export function prevStopOf(s: Stop): Stop | null {
  const i = stopIndex(s);
  return i > 0 ? PAGE_STOPS[i - 1] : null;
}

/** Which way the page turns to go from one stop to another: 1 forward (right page over to the left), -1 back, 0 for no move. */
export function turnDirection(from: Stop, to: Stop): -1 | 0 | 1 {
  const d = stopIndex(to) - stopIndex(from);
  return d > 0 ? 1 : d < 0 ? -1 : 0;
}

/** The open book's view at a stop. The `slug` key is left out (not undefined) for a section's own spread. */
export function bookAt(s: Stop): DeskView {
  return s.slug ? { kind: "book", section: s.section, page: 0, slug: s.slug } : { kind: "book", section: s.section, page: 0 };
}

/** The stop an open-book view is at (null for any other view). A pinned Work row is not a stop of its own: the Work spread is. */
export function stopOf(v: DeskView): Stop | null {
  return v.kind === "book" ? { section: v.section } : null;
}

export type DeskView =
  | { kind: "desk" }
  /** A book brought up toward the camera and waiting to be opened at `section` (the shelf's "focus"). It has no route: its address is "/". */
  | { kind: "focus"; section: Section }
  /** The open book. In Work, `slug` is the row kept open (clicked) in the index, so /work/<slug> lands with that project open. */
  /** `keepRow`: on Play or About, the Work row that was open when the page turned away, so turning back finds it still open (not in the URL). */
  | { kind: "book"; section: Section; page: number; slug?: string; keepRow?: string }
  | { kind: "case"; slug: string }
  | { kind: "canvas"; pieceId: string | null }
  | { kind: "resume" }
  | { kind: "chat" }
  /** The open letter in hand (letter/LetterView.tsx): the envelope brought to the middle of the desk. */
  | { kind: "letter" };

export type DeskAction =
  | { type: "openSection"; section: Section }
  /** The book on the desk was clicked: bring it up and wait; clicked again while waiting, open it at the waiting section. */
  | { type: "clickBook" }
  | { type: "gotoPage"; page: number }
  /** Turn the page of the open book: on to the next stop (PAGE_STOPS) or back. Nothing past either end. */
  | { type: "nextSection" }
  | { type: "prevSection" }
  /** A row of the Work index was clicked: keep it open (its address becomes /work/<slug>). `openSection` work lets it go again. */
  | { type: "openProject"; slug: string }
  /** From the spread (button or scrolling down), or a link inside a case: the case study itself. */
  | { type: "openCase"; slug: string }
  | { type: "openCanvas"; pieceId: string | null }
  | { type: "openResume" }
  | { type: "openChat" }
  | { type: "openLetter" }
  | { type: "back" };

const DESK_VIEW: DeskView = { kind: "desk" };
const bookWork = (page: number): DeskView => ({ kind: "book", section: "work", page });
const available = (slug: string) => rowBySlug(slug)?.available === true;

export function reduce(view: DeskView, a: DeskAction): DeskView {
  switch (a.type) {
    case "openSection":
      // With the envelope on the desk, About is the letter (Dvija, 21 Dec: the nav keeps "About").
      if (a.section === "about" && !LETTER_IN_BOOK) return { kind: "letter" };
      return { kind: "book", section: a.section, page: 0 };
    case "clickBook":
      if (view.kind === "focus") return { kind: "book", section: view.section, page: 0 };
      if (view.kind === "book" || view.kind === "case" || view.kind === "canvas") return view;
      return { kind: "focus", section: "work" };
    case "gotoPage":
      // The Work book has no project pages any more (an index row opens its case directly): there is only page 0.
      return view;
    case "nextSection":
    case "prevSection": {
      if (view.kind !== "book") return view;
      const at = stopOf(view)!;
      const to = a.type === "nextSection" ? nextStopOf(at) : prevStopOf(at);
      if (!to) return view;
      // An open Work row survives the page turn (Dvija, 12 Dec): carried while on the other sections, open again on the way back.
      const row = view.section === "work" ? view.slug : view.keepRow;
      if (!row) return bookAt(to);
      return to.section === "work" ? bookAt({ section: "work", slug: row }) : { ...bookAt(to), keepRow: row } as DeskView;
    }
    case "openProject":
      return available(a.slug) ? bookAt({ section: "work", slug: a.slug }) : view;
    case "openCase":
      // A project whose case study lives on another site has no reader here: the spread's button opens that page itself.
      if (externalCaseOf(a.slug)) return view;
      return { kind: "case", slug: a.slug };
    case "openCanvas":
      return { kind: "canvas", pieceId: a.pieceId };
    case "openResume":
      return { kind: "resume" };
    case "openChat":
      return { kind: "chat" };
    case "openLetter":
      return { kind: "letter" };
    case "back":
      switch (view.kind) {
        case "case":
          // Back from a case study returns to the Work spread with that project open.
          return available(view.slug) ? bookAt({ section: "work", slug: view.slug }) : bookWork(0);
        case "canvas":
          return { kind: "book", section: "playground", page: 0 };
        case "letter":
          // Put away, the envelope goes back where it came from: the About page, or the desk.
          return LETTER_IN_BOOK ? { kind: "book", section: "about", page: 0 } : DESK_VIEW;
        default:
          return DESK_VIEW;
      }
  }
}

export function viewToPath(v: DeskView): string {
  switch (v.kind) {
    case "desk":
    case "focus":
      return "/";
    case "book":
      return v.slug ? `/work/${v.slug}` : `/${v.section}`;
    case "case":
      return `/work/${v.slug}/read`;
    case "canvas":
      return v.pieceId ? `/playground/all/${encodeURIComponent(v.pieceId)}` : "/playground/all";
    case "resume":
      return "/resume";
    case "chat":
      return "/contact";
    case "letter":
      return LETTER_IN_BOOK ? "/about/letter" : "/about";
  }
}

/** Any address maps to some view, never to nothing. */
export function pathToView(path: string): DeskView {
  const parts = path.split(/[?#]/)[0].split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  const [rawHead, rawSecond, third] = parts;
  // Greenera was renamed Solace (14 Dec 2026, briefly Aveneer): old links still open it.
  const second = rawSecond?.toLowerCase() === "greenera" || rawSecond?.toLowerCase() === "aveneer" ? "solace" : rawSecond;
  switch (rawHead?.toLowerCase()) {
    case undefined:
    case "room":
      return DESK_VIEW;
    case "work": {
      const row = second ? rowBySlug(second.toLowerCase()) : undefined;
      if (!row?.available) return bookWork(0);
      // /work/<slug> is the Work spread with that project open; /work/<slug>/read is its case study.
      return third?.toLowerCase() === "read" && !externalCaseOf(row.slug) ? { kind: "case", slug: row.slug } : bookAt({ section: "work", slug: row.slug });
    }
    case "projects": {
      // The legacy address goes to the Work spread with that project open.
      const row = second ? rowBySlug(second.toLowerCase()) : undefined;
      return row?.available ? bookAt({ section: "work", slug: row.slug }) : bookWork(0);
    }
    case "play":
    case "playground":
      // The old canvas addresses (/playground/all/...) land on the spread that replaced it (Dvija, 13 Dec).
      return { kind: "book", section: "playground", page: 0 };
    case "writing":
      return { kind: "book", section: "writing", page: 0 };
    case "about":
    case "letter":
      if (!LETTER_IN_BOOK) return { kind: "letter" };
      return second?.toLowerCase() === "letter" || rawHead?.toLowerCase() === "letter" ? { kind: "letter" } : { kind: "book", section: "about", page: 0 };
    case "resume":
    case "cv":
    case "work-experience":
      return { kind: "resume" };
    case "contact":
      return { kind: "chat" };
    default:
      return DESK_VIEW;
  }
}

/** The canonical address for whatever address the page was opened at, so the first history entry is the real one. */
export function initialPath(path: string): string {
  return viewToPath(pathToView(path));
}
