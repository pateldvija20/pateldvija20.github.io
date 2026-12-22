/**
 * Where the open letter's maroon envelope lives (Dvija, 21 Dec: "implement both and then decide"):
 * - "desk": in the pile on the desk, between the résumé and the book. The book loses its About spread.
 * - "book": on the About spread, where the old About page was.
 * The flow once it is opened is the same either way. Pick one with ?letter=desk or ?letter=book (the address keeps its search as the
 * desk moves between views); the choice is read once, when the page loads. Desk is the default until Dvija decides.
 */
export type LetterPlacement = "desk" | "book";

function read(): LetterPlacement {
  if (typeof window === "undefined") return "desk";
  const q = new URLSearchParams(window.location.search).get("letter");
  if (q === "book" || q === "desk") {
    try {
      localStorage.setItem("letter-placement", q);
    } catch {
      /* private mode: the address alone decides */
    }
    return q;
  }
  try {
    const kept = localStorage.getItem("letter-placement");
    if (kept === "book" || kept === "desk") return kept;
  } catch {
    /* no storage */
  }
  return "desk";
}

export const LETTER_PLACEMENT: LetterPlacement = read();
export const LETTER_IN_BOOK = LETTER_PLACEMENT === "book";
