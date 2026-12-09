/**
 * Marks the page light or dark, as the desk has always done (the bookshelf it grew from did this when its scene loaded): `<html data-theme>`,
 * `color-scheme`, and `--bg` / `--ink` on the root. index.css keys the case studies' shared tokens off `data-theme`. It follows the visitor's
 * system setting (a mode saved under "shelf:theme" wins), and nothing else on the desk changes it. Import for the side effect.
 */
type Mode = "light" | "dark";

const PAGE: Record<Mode, { bg: string; ink: string }> = {
  light: { bg: "#F9FCFF", ink: "#010407" },
  dark: { bg: "#010407", ink: "#F9FCFF" },
};

const KEY = "shelf:theme";

function apply(mode: Mode) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.setProperty("--bg", PAGE[mode].bg);
  root.style.setProperty("--ink", PAGE[mode].ink);
  root.style.colorScheme = mode;
}

if (typeof window !== "undefined") {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  apply(saved === "light" || saved === "dark" ? saved : query.matches ? "dark" : "light");
  // Follow the system until a mode has been saved.
  query.addEventListener("change", (e) => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      /* fall through */
    }
    apply(e.matches ? "dark" : "light");
  });
}

export {};
