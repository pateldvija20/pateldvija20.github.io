/**
 * The desk's opening (the loader), as pure numbers: whether it plays, and what every part of the desk looks like at any moment of it.
 * No React, no three: the runtime (Opening.tsx, FlatDesk, DeskBook, DeskCup, LandShadow) only reads `stateAt(t)` and draws it.
 *
 * "Set down on the desk": the desk starts empty. The two mats slide in; then the résumé, the Work book and the cup are put down one
 * after another, each from a little above (a touch larger, with a wide soft shadow that tightens as it comes down), landing with a tiny
 * press and settling at exactly its rest pose. About 2.2 s from the reveal.
 */

/* ---------- Whether it plays ---------- */

/** sessionStorage key: set once the opening has started in this tab, so later loads skip it. */
export const OPENING_KEY = "desk:opening-seen";

/** The bit of Storage the decision needs (so tests can pass a fake). */
export type KeyValueStore = { getItem(k: string): string | null; setItem(k: string, v: string): void };

/**
 * Does the opening play on this load? Only on the first load of "/" in a tab: never for a deep link (any other path), never under
 * reduced motion, never once seen. A storage that throws (private modes) counts as not seen, as the shelf does.
 */
export function openingDue(path: string, reducedMotion: boolean, store: KeyValueStore | null): boolean {
  if (path !== "/" || reducedMotion) return false;
  try {
    return !store || !store.getItem(OPENING_KEY);
  } catch {
    return true;
  }
}

/** Remembers, for this tab, that the opening has started. Never throws. */
export function markOpeningSeen(store: KeyValueStore | null): void {
  try {
    store?.setItem(OPENING_KEY, "1");
  } catch {
    /* storage unavailable: the opening may play again on reload, which is harmless */
  }
}

/* ---------- The plan ---------- */

/** When each part starts and how long it takes, in seconds from the reveal. Mats, then résumé, book, cup. */
export const BEATS = {
  mats: { start: 0, dur: 0.8 },
  /** The cutting mat slides in a beat behind the linen one, so the two read as two things. */
  matsCut: { start: 0.12, dur: 0.8 },
  resume: { start: 0.4, dur: 0.9 },
  book: { start: 0.85, dur: 0.9 },
  cup: { start: 1.3, dur: 0.9 },
} as const;

/** The whole opening, seconds from the reveal. */
export const DURATION = Math.max(...Object.values(BEATS).map((b) => b.start + b.dur));

/** How much larger a part is while it is held above the desk (1.10 = 10 %). */
export const LIFT_SCALE = 0.1;
/**
 * The slide the mats come in from, desk px: up from below only. Both mats run off the window's edges, so any slide or turn sideways would
 * pull a strip of bare desk in at the left or right edge; sliding up from below only ever moves their edge off the bottom.
 */
export const MATS_FROM = { dx: 0, dy: 64, rot: 0 };
/** Where a landing shadow is thrown while the part is held up, desk px (it comes back under the part as it lands). */
export const SHADOW_THROW = { dx: 18, dy: 46 };

/**
 * The faint contact shadow each part keeps once it is down (its landing shadow's alpha at rest). The résumé has its own paper shadow in
 * the flat layer, and the cup its own floor shadow in its model, so only the book keeps one here. It is part of the rest state, so a load
 * with no opening (reload, deep link) starts with it and the end of the opening matches that exactly.
 */
export const REST_SHADOW = { resume: 0, book: 0.11, cup: 0 } as const;

export type MatsState = { alpha: number; dx: number; dy: number; rot: number };

/** One part being set down. */
export type DropState = {
  /** Multiply the part's rest size by this (1 once landed; a hair under 1 for a moment as it presses down). */
  scale: number;
  /** 0 before it arrives, 1 once it is there: how visible the part is. */
  alpha: number;
  /** The soft landing shadow: how wide it is next to the part's own footprint (1 = the footprint), how dark (it settles to REST_SHADOW), and how far it is thrown (0 = right under, 1 = SHADOW_THROW). */
  shadowSpread: number;
  shadowAlpha: number;
  shadowThrow: number;
  /** The part has landed: the cursor tilt and the rest of the page may take over. */
  landed: boolean;
};

export type OpeningState = {
  /** Seconds into the plan. */
  t: number;
  /** The linen mat, and the cutting mat a beat behind it. */
  mats: MatsState;
  matsCut: MatsState;
  resume: DropState;
  book: DropState;
  cup: DropState;
  /** All of it is down. */
  done: boolean;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
const easeOut = (k: number, pow: number) => 1 - Math.pow(1 - clamp01(k), pow);

/** The fall takes this share of a drop, the press and settle the next, and the shadow has settled to its rest strength by the end. */
const FALL = 0.62;
const SETTLE = 0.85;
const SHADOW_FADE_FROM = 0.6;

export function matsAt(t: number, beat: { start: number; dur: number } = BEATS.mats): MatsState {
  const p = clamp01((t - beat.start) / beat.dur);
  const e = easeOut(p, 3);
  return { alpha: smooth(p / 0.6), dx: MATS_FROM.dx * (1 - e) + 0, dy: MATS_FROM.dy * (1 - e) + 0, rot: MATS_FROM.rot * (1 - e) + 0 };
}

export function dropAt(t: number, beat: { start: number; dur: number }, rest = 0): DropState {
  const p = clamp01((t - beat.start) / beat.dur);
  if (p >= 1) return { scale: 1, alpha: 1, shadowSpread: 1, shadowAlpha: rest, shadowThrow: 0, landed: true };
  const e = smooth(p / FALL); // 0 held up .. 1 on the desk: it hangs a moment, lowers, and settles
  // The press: once it touches it dips a hair under its rest size and comes back (the tiny overshoot).
  const s = clamp01((p - FALL) / (SETTLE - FALL));
  const dip = -0.014 * Math.sin(Math.PI * s);
  return {
    scale: 1 + LIFT_SCALE * (1 - e) + dip,
    alpha: smooth(p / 0.14),
    shadowSpread: 1 + 0.4 * (1 - e),
    shadowAlpha: (rest + ((0.2 + 0.28 * e) - rest) * (1 - smooth((p - SHADOW_FADE_FROM) / (1 - SHADOW_FADE_FROM)))) * smooth(p / 0.14),
    shadowThrow: 1 - e,
    landed: false,
  };
}

export function stateAt(t: number): OpeningState {
  return {
    t,
    mats: matsAt(t),
    matsCut: matsAt(t, BEATS.matsCut),
    resume: dropAt(t, BEATS.resume, REST_SHADOW.resume),
    book: dropAt(t, BEATS.book, REST_SHADOW.book),
    cup: dropAt(t, BEATS.cup, REST_SHADOW.cup),
    done: t >= DURATION,
  };
}

/** Everything where it rests: the state of an ordinary load, and of the end of the opening. */
export const landed = (): OpeningState => stateAt(DURATION);
