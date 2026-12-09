/** Zoom maths for the Resume viewer. Pure: no React, no DOM. */
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;
/** One button or key press. */
export const ZOOM_STEP = 1.25;

export function clampZoom(z: number): number {
  if (Number.isNaN(z)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

export function stepZoom(z: number, dir: 1 | -1): number {
  return clampZoom(dir > 0 ? z * ZOOM_STEP : z / ZOOM_STEP);
}

/** Zoom multiplier for one wheel event (ctrl/cmd + wheel, or a trackpad pinch, which arrives as ctrl + wheel). Capped per event. */
export function wheelFactor(deltaY: number): number {
  if (!Number.isFinite(deltaY)) return 1;
  const f = Math.exp(-deltaY * 0.0025);
  return Math.min(1.5, Math.max(1 / 1.5, f));
}
