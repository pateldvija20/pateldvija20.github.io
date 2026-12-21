import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { DARK_GREY } from "../shades.ts";

/** `active` reads whether any 3D object is hovered right now. */
type Hit = { enter: () => void; leave: () => void; active: () => boolean };
const HitContext = createContext<Hit>({ enter: () => {}, leave: () => {}, active: () => false });
export const useHit = () => useContext(HitContext);

export function HitProvider({ children, kind }: { children: ReactNode; kind?: string }) {
  const gl = useThree((s) => s.gl);
  const n = useRef(0);
  const apply = useCallback(() => {
    gl.domElement.style.pointerEvents = n.current > 0 ? "auto" : "none";
    document.body.style.cursor = n.current > 0 ? "pointer" : "";
  }, [gl]);
  const hit = useMemo<Hit>(
    () => ({
      enter: () => {
        n.current++;
        apply();
      },
      leave: () => {
        n.current = Math.max(0, n.current - 1);
        apply();
      },
      active: () => n.current > 0,
    }),
    [apply],
  );
  // A view change (Esc putting a waiting book back, say) can remove the hovered object without a pointer-leave: clear the hover so the
  // canvas does not stay catching the pointer, and the cursor stays a pointer, until the pointer next moves.
  useEffect(() => {
    n.current = 0;
    apply();
  }, [kind, apply]);
  // On unmount (also StrictMode's remount) the counter cannot stay stuck: reset it and release the cursor and canvas.
  useEffect(
    () => () => {
      n.current = 0;
      document.body.style.cursor = "";
      gl.domElement.style.pointerEvents = "none";
    },
    [gl],
  );
  return <HitContext.Provider value={hit}>{children}</HitContext.Provider>;
}


/** True when a pointer event landed on an HTML view that covers the scene (`data-blocks-scene`): the 3D objects under it must ignore it. */
export function isBlocked(e: { nativeEvent?: Event }): boolean {
  const t = e.nativeEvent?.target;
  // An element the click itself removed (a page's arrow that swapped the page) is HTML that was over the scene, not the scene.
  if (t instanceof Element && !t.isConnected) return true;
  return t instanceof Element && t.closest("[data-blocks-scene]") !== null;
}

/** How dark the chat's scrim has made the desk, 0..1 (the scrim's own opacity), written by the book each frame and read by its landing shadow so it fades with it. */
export const bookDim = { v: 0 };
/** The closed book's shine, written by the book each frame: `hover` 0..1 (the pointer over it), `open` 0..1 and the cover's world normal (n). The light follows the cursor (Dvija, 11 Dec). */
export const bookGlow = { hover: 0, open: 0, nx: 0, ny: 1, nz: 0 };
/** How far the desk has gone dark behind a selected (waiting) book, 0..1, like the résumé's backdrop (Dvija, 11 Dec). Eased by the book; read by the cup, coaster and shadows. */
export const deskDark = { v: 0 };
/** The desk menu's Work, Play or About link is hovered: the book lifts as if hovered (DeskChrome). */
export const menuHint = { book: false };
/** Eased about as fast as the HTML backdrop's 320 ms opacity transition (tabletop.css .desk-dark). */
export const DARK_RATE = 9;
/** The chat scrim no longer dims the desk (alpha 0); kept so the coaster/book share one value. */
export const SCRIM = { color: DARK_GREY[50], alpha: 0 };
