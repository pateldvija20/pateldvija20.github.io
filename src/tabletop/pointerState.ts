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

/**
 * What moves the cover foil's rainbow on a phone (Dvija, 11 Dec), -1..1 like `pointer`: the phone's tilt where the browser gives it
 * without asking (Android), else a finger moving on the screen. `amount()` fades out a moment after the last input.
 */
export const holoInput = {
  x: 0,
  y: 0,
  last: -1e9,
  amount(): number {
    const age = performance.now() - this.last;
    return age < 600 ? 0.85 : Math.max(0, 0.85 * (1 - (age - 600) / 900));
  },
};

/**
 * iPhones and iPads only give the tilt after asking (a system pop-up). Asked once, on the first tap of the book (Dvija, 18 Dec); call it
 * from inside the tap's own handler, as Safari requires. Elsewhere it does nothing.
 */
let askedMotion = false;
export function askMotion(): void {
  if (askedMotion || typeof window === "undefined") return;
  askedMotion = true;
  const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (D && typeof D.requestPermission === "function") D.requestPermission().catch(() => {});
}

/** Starts listening for tilt and touch; returns the stop function. */
export function trackHolo(): () => void {
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    holoInput.x = Math.max(-1, Math.min(1, e.gamma / 30));
    holoInput.y = Math.max(-1, Math.min(1, (e.beta - 40) / 30));
    holoInput.last = performance.now();
  };
  const onTouch = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    Object.assign(holoInput, pointerUnit(e.clientX, e.clientY, window.innerWidth, window.innerHeight));
    holoInput.last = performance.now();
  };
  window.addEventListener("deviceorientation", onTilt);
  window.addEventListener("pointermove", onTouch, { passive: true });
  window.addEventListener("pointerdown", onTouch, { passive: true });
  return () => {
    window.removeEventListener("deviceorientation", onTilt);
    window.removeEventListener("pointermove", onTouch);
    window.removeEventListener("pointerdown", onTouch);
  };
}
