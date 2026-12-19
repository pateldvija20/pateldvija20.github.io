/**
 * The stamp's sounds (Dvija, 19 Dec: a recorded sample). The thunk is meant to be a real rubber stamp hitting paper, picked by Dvija
 * from Pixabay (free licence), cut into a few hits and saved as /assets/playground/stamp/sound/stamp-1.mp3, -2, -3. Until those files
 * are in, a synthesised thunk stands in: a low thump with a short papery slap on top. The inkpad has a softer pat.
 *
 * The audio context is made on the first press inside the tool (browsers only allow sound after a gesture), so the first stamp
 * already sounds. The site has no global mute (searched 10 Dec); if one is added, check it in `ready`.
 */

let ctx: AudioContext | null = null
let samples: AudioBuffer[] = []
let loading = false
let last = -1
let noise: AudioBuffer | null = null

const SAMPLE_SRC = [1, 2, 3].map((n) => `/assets/playground/stamp/sound/stamp-${n}.mp3`)

function load(c: AudioContext) {
  if (loading) return
  loading = true
  void Promise.all(
    SAMPLE_SRC.map((src) =>
      fetch(src)
        .then((r) => (r.ok && (r.headers.get("content-type") ?? "").startsWith("audio") ? r.arrayBuffer() : Promise.reject()))
        .then((b) => c.decodeAudioData(b))
        .catch(() => null),
    ),
  ).then((bufs) => {
    samples = bufs.filter((b): b is AudioBuffer => !!b)
  })
}

/** Call from a pointerdown or keydown: makes (or wakes) the context. */
export function unlockStampAudio() {
  try {
    if (!ctx) {
      const C: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!C) return
      ctx = new C()
    }
    if (ctx.state === "suspended") void ctx.resume()
    load(ctx)
  } catch {
    ctx = null
  }
}

const ready = () => !!ctx && ctx.state !== "closed"

function noiseBuf(c: AudioContext) {
  if (noise) return noise
  const len = Math.floor(c.sampleRate * 0.25)
  noise = c.createBuffer(1, len, c.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return noise
}

function burst(c: AudioContext, t0: number, dur: number, freq: number, type: BiquadFilterType, peak: number) {
  const src = c.createBufferSource()
  src.buffer = noiseBuf(c)
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t0, Math.random() * 0.1)
  src.stop(t0 + dur + 0.02)
}

/** The stamp meeting the paper. `loud` 0..1. */
export function thunk(loud = 1) {
  if (!ready() || !ctx) return
  const c = ctx
  const l = 0.45 + 0.55 * Math.min(1, Math.max(0, loud))
  if (samples.length) {
    let k = Math.floor(Math.random() * samples.length)
    if (samples.length > 1 && k === last) k = (k + 1) % samples.length
    last = k
    const src = c.createBufferSource()
    src.buffer = samples[k]
    src.playbackRate.value = 0.95 + Math.random() * 0.1
    const g = c.createGain()
    g.gain.value = 0.8 * l
    src.connect(g).connect(c.destination)
    src.start()
    return
  }
  const t0 = c.currentTime
  // The thump: a sine falling from about 150 to 55 Hz.
  const o = c.createOscillator()
  const og = c.createGain()
  o.type = "sine"
  o.frequency.setValueAtTime(150 + Math.random() * 20, t0)
  o.frequency.exponentialRampToValueAtTime(55, t0 + 0.12)
  og.gain.setValueAtTime(0.0001, t0)
  og.gain.linearRampToValueAtTime(0.5 * l, t0 + 0.004)
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
  o.connect(og).connect(c.destination)
  o.start(t0)
  o.stop(t0 + 0.18)
  // The body of the hit, then the paper's slap.
  burst(c, t0, 0.09, 700, "lowpass", 0.35 * l)
  burst(c, t0, 0.025, 2600, "bandpass", 0.18 * l)
}

/** The stamp dabbed on an inkpad. */
export function pat() {
  if (!ready() || !ctx) return
  const t0 = ctx.currentTime
  burst(ctx, t0, 0.06, 900, "lowpass", 0.22)
  burst(ctx, t0 + 0.07, 0.05, 900, "lowpass", 0.14)
}

/** Picking a stamp up off the rack: a light wooden tick. */
export function tick() {
  if (!ready() || !ctx) return
  burst(ctx, ctx.currentTime, 0.03, 1800, "bandpass", 0.12)
}
