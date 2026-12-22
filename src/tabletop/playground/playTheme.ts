/**
 * The Playground spread's colours by site theme (`<html data-theme>`, three/pageTheme.ts) (Dvija, 16 Dec): the light theme has the dark plum
 * #130421 spread with pale type; the dark theme the light lilac spread with plum type. These are the same values as the `--pg-*` variables at the top of
 * views/playgroundView.css (the live spread) and are what the page-turn copy (scene/caseHeroArt.ts drawPlayground) paints, so change them together.
 * Never pure black or white.
 */
import { WHITE } from "../shades.ts";

export type PlayMode = "light" | "dark";

export type PlayColors = {
  /** The spread's ground. */
  bg: string;
  /** The PLAYGROUND wordmark. */
  word: string;
  /** The current project's number, and the arrows. */
  count: string;
  /** The total. */
  total: string;
  /** The keycaps' tops. */
  cap: string;
  /** The keys' bases and outlines. */
  key: string;
};

export const PLAY_THEME: Record<PlayMode, PlayColors> = {
  light: { bg: "#130421", word: WHITE.base, count: WHITE.base, total: "#4a3a66", cap: WHITE[10], key: "#aa7dff" },
  dark: { bg: "#e6dcfa", word: "#130421", count: "#130421", total: "#c2b2ec", cap: "#f7f3fd", key: "#6b45c9" },
};

/** The site's theme right now. */
export function playMode(): PlayMode {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
