/**
 * The coin clink: six single coin-into-glass hits cut from a recording Dvija chose (10 Dec): "Drop Coin into Glass" by freesound_community on
 * Pixabay (pixabay.com/sound-effects/film-special-effects-drop-coin-into-glass-33522), under the Pixabay Content License (free, no credit
 * needed). They live in /assets/projects/billy-and-buddy/sound/ and are fetched and decoded once audio is unlocked; until they are in, the
 * synthesised clink below stands in. Browsers only let audio start after a gesture, so the context
 * is made lazily on the first pointerdown, keydown or click anywhere on the page; until then `clink` does nothing and the coins move silently.
 * The site has no global mute or sound setting (searched 10 Dec); if one is added, check it in `canPlay`.
 */

let ctx: AudioContext | null = null;
let installs = 0;
let off: (() => void) | null = null;

const SAMPLE_SRC = [1, 2, 3, 4, 5, 6].map((n) => `/assets/projects/billy-and-buddy/sound/clink-${n}.mp3`);
let samples: AudioBuffer[] = [];
let loading = false;
let lastSample = -1;

function loadSamples(c: AudioContext) {
  if (loading) return;
  loading = true;
  void Promise.all(
    SAMPLE_SRC.map((src) =>
      fetch(src)
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .catch(() => null),
    ),
  ).then((bufs) => {
    samples = bufs.filter((b): b is AudioBuffer => !!b);
  });
}

/** One recorded hit, a different one from last time, its pitch nudged a little per coin so a run of landings never repeats exactly. */
function playSample(c: AudioContext, pitch: number, loud: number): boolean {
  if (!samples.length) return false;
  let k = Math.floor(Math.random() * samples.length);
  if (samples.length > 1 && k === lastSample) k = (k + 1) % samples.length;
  lastSample = k;
  const src = c.createBufferSource();
  src.buffer = samples[k];
  src.playbackRate.value = 0.94 + 0.12 * pitch;
  const g = c.createGain();
  g.gain.value = 0.55 * (0.35 + 0.65 * Math.min(1, Math.max(0, loud)));
  src.connect(g).connect(c.destination);
  src.start();
  return true;
}

function unlock() {
  try {
    if (!ctx) {
      const C: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      ctx = new C();
    }
    if (ctx.state === "suspended") void ctx.resume();
    loadSamples(ctx);
  } catch {
    ctx = null;
  }
}

/** Listens for the first gesture (shared by every left page; call the returned function to let go). */
export function installAudioUnlock(): () => void {
  if (installs++ === 0) {
    const ev = ["pointerdown", "keydown", "click"] as const;
    for (const e of ev) window.addEventListener(e, unlock, { capture: true, passive: true });
    off = () => {
      for (const e of ev) window.removeEventListener(e, unlock, { capture: true });
    };
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--installs === 0) {
      off?.();
      off = null;
    }
  };
}

function canPlay(): boolean {
  return !!ctx && ctx.state === "running";
}

/** Whether the page has had its gesture and audio can sound. */
export function audioReady(): boolean {
  return canPlay();
}

/** One short clink: a recorded hit (above) when loaded, else two detuned high partials with a fast decay (about 110 ms). `pitch` is 0..1 (per coin, so each rings slightly differently); `loud` is 0..1. */
export function clink(pitch: number, loud = 1): boolean {
  if (!canPlay() || !ctx) return false;
  if (playSample(ctx, pitch, loud)) return true;
  const t0 = ctx.currentTime;
  const base = 2350 * (0.88 + 0.26 * pitch);
  const master = ctx.createGain();
  const peak = 0.12 * (0.55 + 0.45 * Math.min(1, Math.max(0, loud)));
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.linearRampToValueAtTime(peak, t0 + 0.002);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
  master.connect(ctx.destination);
  const parts: [OscillatorType, number, number][] = [
    ["sine", base, 1],
    ["triangle", base * 1.51 + 9, 0.55],
    ["sine", base * 2.76, 0.25],
  ];
  for (const [type, f, g] of parts) {
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    og.gain.value = g;
    o.connect(og);
    og.connect(master);
    o.start(t0);
    o.stop(t0 + 0.13);
  }
  return true;
}
