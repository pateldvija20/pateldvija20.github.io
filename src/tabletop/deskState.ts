/** Which view the desk is showing, and how URLs and actions move between views. Pure: no React, no three. */
import { WORK_ROWS, rowBySlug } from "./workIndex.ts";

export type Section = "work" | "playground" | "about";

/**
 * One place the open book can be turned to: a section's own spread, or (in Work) one project's spread. Turning the page goes one
 * step along PAGE_STOPS: Work index, then each AVAILABLE project, then Playground, then About.
 */
export type Stop = { section: Section; slug?: string };

export const PAGE_STOPS: readonly Stop[] = [
  { section: "work" },
  ...WORK_ROWS.filter((r) => r.available).map((r): Stop => ({ section: "work", slug: r.slug })),
  { section: "playground" },
  { section: "about" },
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

/** The stop an open-book view is at (null for any other view). */
export function stopOf(v: DeskView): Stop | null {
  return v.kind === "book" ? { section: v.section, ...(v.slug ? { slug: v.slug } : null) } : null;
}

export type DeskView =
  | { kind: "desk" }
  /** A book brought up toward the camera and waiting to be opened at `section` (the shelf's "focus"). It has no route: its address is "/". */
  | { kind: "focus"; section: Section }
  /** The open book. `slug` is set on a Work project's own spread (left page its hero, right page its text and the "Read the case study" button). */
  | { kind: "book"; section: Section; page: number; slug?: string }
  | { kind: "case"; slug: string }
  | { kind: "canvas"; pieceId: string | null }
  | { kind: "resume" }
  | { kind: "chat" };

export type DeskAction =
  | { type: "openSection"; section: Section }
  /** The book on the desk was clicked: bring it up and wait; clicked again while waiting, open it at the waiting section. */
  | { type: "clickBook" }
  | { type: "gotoPage"; page: number }
  /** Turn the page of the open book: on to the next stop (PAGE_STOPS) or back. Nothing past either end. */
  | { type: "nextSection" }
  | { type: "prevSection" }
  /** An available row of the Work index was chosen: turn to that project's spread. */
  | { type: "openProject"; slug: string }
  /** From the spread (button or scrolling down), or a link inside a case: the case study itself. */
  | { type: "openCase"; slug: string }
  | { type: "openCanvas"; pieceId: string | null }
  | { type: "openResume" }
  | { type: "openChat" }
  | { type: "back" };

const DESK_VIEW: DeskView = { kind: "desk" };
const bookWork = (page: number): DeskView => ({ kind: "book", section: "work", page });
const available = (slug: string) => rowBySlug(slug)?.available === true;

export function reduce(view: DeskView, a: DeskAction): DeskView {
  switch (a.type) {
    case "openSection":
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
      return to ? bookAt(to) : view;
    }
    case "openProject":
      return available(a.slug) ? bookAt({ section: "work", slug: a.slug }) : view;
    case "openCase":
      return { kind: "case", slug: a.slug };
    case "openCanvas":
      return { kind: "canvas", pieceId: a.pieceId };
    case "openResume":
      return { kind: "resume" };
    case "openChat":
      return { kind: "chat" };
    case "back":
      switch (view.kind) {
        case "case":
          // Back from a case study returns to that project's spread.
          return available(view.slug) ? bookAt({ section: "work", slug: view.slug }) : bookWork(0);
        case "canvas":
          return { kind: "book", section: "playground", page: 0 };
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
  const [rawHead, second, third] = parts;
  switch (rawHead?.toLowerCase()) {
    case undefined:
    case "room":
      return DESK_VIEW;
    case "work": {
      const row = second ? rowBySlug(second.toLowerCase()) : undefined;
      if (!row?.available) return bookWork(0);
      // /work/<slug> is the project's spread; /work/<slug>/read is its case study.
      return third?.toLowerCase() === "read" ? { kind: "case", slug: row.slug } : bookAt({ section: "work", slug: row.slug });
    }
    case "projects": {
      // The legacy address goes to the spread (the case study is one step on from it).
      const row = second ? rowBySlug(second.toLowerCase()) : undefined;
      return row?.available ? bookAt({ section: "work", slug: row.slug }) : bookWork(0);
    }
    case "play":
    case "playground":
      if (second === "all") return { kind: "canvas", pieceId: third ?? null };
      return { kind: "book", section: "playground", page: 0 };
    case "about":
      return { kind: "book", section: "about", page: 0 };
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
