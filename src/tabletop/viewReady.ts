import { useLayoutEffect, useRef } from "react";

/**
 * Which section spread's HTML is up and painted, and since when. After a page turn the book keeps drawing the section's pages until
 * then (scene/DeskBook holdArt), so the seconds a view spends loading its code, decoding its pictures or waiting on fonts never show
 * blank paper (Dvija, 16 Dec: the spread went white for a moment after every turn).
 */
export const viewReady = { key: "", at: 0 };

/** Longest a view waits on its pictures before it shows anyway, ms. */
const READY_CAP_MS = 1500;

/**
 * Marks a spread view's box ready (data-ready) once its pictures are decoded and the fonts are in; flip.css keeps it hidden until then.
 * Two frames later, once it has painted, `viewReady` names it.
 */
export function useViewReady<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    let raf = 0;
    if (viewReady.key === key) viewReady.key = "";
    const done = () => {
      if (!live || el.dataset.ready !== undefined) return;
      el.dataset.ready = "";
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          if (!live) return;
          viewReady.key = key;
          viewReady.at = performance.now();
        });
      });
    };
    const cap = window.setTimeout(done, READY_CAP_MS);
    // Not the pages a view keeps hidden (the Work index's other projects' left pages).
    const imgs = [...el.querySelectorAll("img")].filter((im) => !im.closest('[data-state="off"]'));
    Promise.all([...imgs.map((im) => im.decode().catch(() => undefined)), document.fonts?.ready]).then(() => {
      window.clearTimeout(cap);
      done();
    });
    return () => {
      live = false;
      window.clearTimeout(cap);
      cancelAnimationFrame(raf);
      if (viewReady.key === key) viewReady.key = "";
    };
  }, [key]);
  return ref;
}
