/**
 * The opening's live state, shared by the overlay that runs the clock (Opening.tsx), the flat desk and the 3D objects. A plain object
 * read every frame, as the shelf's `anim` is: nothing here re-renders React.
 */
import { landed, stateAt, type OpeningState } from "./openingPlan.ts";

export const opening: {
  /** What the desk looks like right now. Everything at rest unless an opening is on its way (primeOpening). */
  state: OpeningState;
  /** The 3D scene has drawn its first frames: the clock may start. */
  sceneReady: boolean;
} = { state: landed(), sceneReady: false };

const subs = new Set<() => void>();

/** Calls `fn` whenever the state changes; returns the stop function. */
export function subscribeOpening(fn: () => void): () => void {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

export function setOpeningState(s: OpeningState): void {
  opening.state = s;
  subs.forEach((f) => f());
}

/** An opening is going to play: start from the empty desk, so nothing is ever drawn at rest first. */
export function primeOpening(): void {
  opening.state = stateAt(0);
}

const readySubs = new Set<() => void>();

/** The 3D scene reports it is drawn (DeskScene), or that it will never be (the error boundary). Tells everyone waiting on it. */
export function markSceneReady(): void {
  opening.sceneReady = true;
  const fns = [...readySubs];
  readySubs.clear();
  fns.forEach((f) => f());
}

/** Calls `fn` once the 3D scene is drawn (at once if it already is); returns the stop function. */
export function whenSceneReady(fn: () => void): () => void {
  if (opening.sceneReady) {
    fn();
    return () => {};
  }
  readySubs.add(fn);
  return () => {
    readySubs.delete(fn);
  };
}
