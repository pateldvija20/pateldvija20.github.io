/** When a coin should clink: a coin has to be pushed past a speed (and must slow again before it can clink once more), and the whole page clinks at most once every `gap` ms. */

export interface ClinkGate {
  /** performance.now() of the last clink, anywhere. */
  last: number;
  /** Per coin: true once it has slowed below `off`, so the next fast push counts. */
  armed: boolean[];
}

export interface ClinkOpts {
  /** Speed (frame px per second) a push must pass. */
  on: number;
  /** Speed it must fall back under to count again. */
  off: number;
  /** Least ms between any two clinks. */
  gap: number;
}

export const CLINK: ClinkOpts = { on: 420, off: 200, gap: 70 };

export function makeGate(n: number): ClinkGate {
  return { last: -1e9, armed: new Array<boolean>(n).fill(true) };
}

/** Feeds one coin's current speed. Returns true if it should clink now (and records it). */
export function clinkCheck(g: ClinkGate, i: number, speed: number, now: number, o: ClinkOpts = CLINK): boolean {
  if (speed < o.off) {
    g.armed[i] = true;
    return false;
  }
  if (speed < o.on || !g.armed[i]) return false;
  g.armed[i] = false;
  if (now - g.last < o.gap) return false;
  g.last = now;
  return true;
}
