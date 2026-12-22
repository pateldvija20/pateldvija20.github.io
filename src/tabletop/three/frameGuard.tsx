import { useMemo } from "react";
import { useThree } from "@react-three/fiber";

type FrameRef = { current: (...args: unknown[]) => void };
type Internal = { subscribe: (ref: FrameRef, priority: number, store: unknown) => () => void; __guarded?: boolean };

/**
 * Error boundaries can't see errors thrown inside useFrame, and one of those stops every later callback that frame. This wraps
 * every frame callback so one that throws is reported once and switched off, and everything else carries on. Mount it first in the Canvas.
 */
export default function FrameGuard() {
  const internal = useThree((s) => s.internal) as unknown as Internal;
  useMemo(() => {
    if (internal.__guarded) return;
    internal.__guarded = true;
    const subscribe = internal.subscribe;
    internal.subscribe = (ref, priority, store) => {
      let dead = false;
      const safe: FrameRef = {
        current: (...args) => {
          if (dead) return;
          try {
            ref.current(...args);
          } catch (err) {
            dead = true;
            console.warn("[desk] a frame callback threw and was switched off:", err);
          }
        },
      };
      return subscribe(safe, priority, store);
    };
  }, [internal]);
  return null;
}
