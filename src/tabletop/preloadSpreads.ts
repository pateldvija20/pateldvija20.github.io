import { VIEWS } from "./views.ts";
import { PLAY_PROJECTS } from "./playground/projects.ts";
import { SLIDES } from "./playground/hacksvitSlides.ts";
import { NARROW_QUERY } from "./views/useNarrow.ts";

/**
 * Everything a first page turn needs, loaded while the desk is idle (after its first paint, off the opening's frames): every spread's module
 * (VIEWS), every section's and project's page-turn textures (scene/caseHeroArt.ts, drawn a few at a time), and the Playground's pictures
 * (the project covers, HackSVIT's slideshow pictures and the bottle still), so no spread or turning leaf is stale or blank the first time.
 * The scene's own `warmCaseHeroes` then sends the finished textures to the graphics card as the book opens.
 */

const held: HTMLImageElement[] = [];
let started = false;

function loadImages(srcs: string[]) {
  for (const src of new Set(srcs)) {
    const im = new Image();
    im.decoding = "async";
    im.src = src;
    held.push(im); // kept, so the decoded picture is not dropped before the Playground asks for it
  }
}

/** The Playground's pictures: the covers (the carousel's and the turn's), and the HackSVIT slideshow's, the bottle still among them. */
export function playgroundImageSrcs(): string[] {
  return [...PLAY_PROJECTS.flatMap((p) => (p.cover ? [p.cover.src] : [])), ...SLIDES.map((s) => s.src)];
}

/** Starts loading everything once; later calls do nothing. */
export function preloadSpreads() {
  if (started) return;
  started = true;
  const narrow = window.matchMedia(NARROW_QUERY).matches;
  void Promise.all(Object.values(VIEWS).map((load) => load().catch(() => null)));
  loadImages(playgroundImageSrcs());
  // A phone's pages are HTML sheets, but the book still opens on its section's printed spread before the sheet grows out of its right
  // page (Dvija's phone screens, 18 Dec): the four sections' pages only, no case pages.
  void import("./scene/caseHeroArt.ts").then((m) =>
    narrow ? m.SECTION_KEYS.forEach((k, i) => window.setTimeout(() => m.caseHeroTextures(k, m.PAGE_ASPECT), i * 40)) : m.preloadCaseHeroes(m.PAGE_ASPECT),
  );
}

/** Runs `preloadSpreads` when the browser is idle (a timer where `requestIdleCallback` is missing); returns the cancel. */
export function schedulePreloadSpreads(): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(preloadSpreads, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const t = window.setTimeout(preloadSpreads, 1500);
  return () => window.clearTimeout(t);
}
