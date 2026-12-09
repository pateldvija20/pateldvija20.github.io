/**
 * Where the pointer is, -1..1 across and down the window, shared by the desk's lean (TabletopApp) and the waiting book's tilt
 * (scene/DeskBook). Written by one listener; read each frame. Off for touch and reduced motion.
 */
import { pointerUnit } from "./lean.ts";

export const pointer = { x: 0, y: 0 };

/** True when the pointer can hover (a mouse or trackpad) and the visitor has not asked for less motion. */
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/** Starts listening; returns the stop function. */
export function trackPointer(): () => void {
  const on = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    Object.assign(pointer, pointerUnit(e.clientX, e.clientY, window.innerWidth, window.innerHeight));
  };
  const leave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };
  window.addEventListener("pointermove", on, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  return () => {
    window.removeEventListener("pointermove", on);
    document.documentElement.removeEventListener("pointerleave", leave);
  };
}
