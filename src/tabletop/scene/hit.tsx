import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";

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
  return t instanceof Element && t.closest("[data-blocks-scene]") !== null;
}

/** How dark the chat's scrim has made the desk, 0..1 (the scrim's own opacity), written by the book each frame and read by its landing shadow so it fades with it. */
export const bookDim = { v: 0 };
/** The scrim's colour and strength (chatPanel.css .dchat-scrim: rgb(16 16 16 / 0.62)). */
export const SCRIM = { color: "#101010", alpha: 0.62 };
