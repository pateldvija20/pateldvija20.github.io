import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { ICONS, ICON_BOX, type IconKey } from "./art";
import { SPIN_FRAMES, tagParts } from "./parts";
import { WHITE } from "../../../shades";

/**
 * The Icons project (Dvija, 21 Dec): her ten topic icons in her recoloured set (Figma 403:8755), laid out as the Stickers page is:
 * a show reel across the top, then one card per icon, two to a row.
 *
 * - The reel: all ten on their tiles in a 5 x 2 grid, each acting out its topic in turn, a wave across the grid. It is the card to
 *   record as the page's video (and the Playground grid's thumbnail draws the same grid live).
 * - A card per icon: the icon large on its own pale tile colour, bobbing, playing its act on a gentle loop by itself.
 *
 * Each act is snappy and a touch exaggerated, as the stickers' are: a wind-up, a fast move on an ease-out, an overshoot, a settle.
 */

/** Quick off the mark, soft at the end: each keyframe step of an act. */
const SNAP = "cubic-bezier(0.2, 0.9, 0.3, 1)";

/** One part's move: its keyframes, where it turns from, when it starts and how long it runs (ms; the act's length if left out),
 * and `sel` to reach an element inside the part (the badge's circle, whose fill changes). */
type Move = { frames: string; origin?: string; delay?: number; ms?: number; ease?: string; sel?: string; count?: number; fill?: string; rest?: string };

/** A reaction pill: hidden, then it pops in low and floats up into its place. */
const pillUp: Move = {
  ms: 800,
  frames: "0%{opacity:0;transform:translateY(26px) scale(.4)}45%{opacity:1;transform:translateY(-5px) scale(1.06)}70%{transform:translateY(1px) scale(.98)}100%{opacity:1;transform:none}",
};
/** A coin: a hop with a spin, landing with a little bounce. */
const coinFlip: Move = {
  ms: 1200,
  frames: "0%{transform:none}14%{transform:translateY(4px)}38%{transform:translateY(-28px) scaleX(-1)}60%{transform:translateY(0) scaleX(1)}72%{transform:translateY(-6px)}84%,100%{transform:none}",
};
/** A note lifting and fluttering. */
const billFlutter: Move = {
  frames: "0%{transform:none}20%{transform:translateY(-10px) rotate(4deg)}40%{transform:translateY(-14px) rotate(-3deg)}60%{transform:translateY(-4px) rotate(2deg)}80%,100%{transform:none}",
};
/** A note jumping up out of the wallet and dropping back. */
const billRise = (turn: string): Move => ({
  ms: 1000,
  frames: `0%{transform:none}16%{transform:translateY(5px)}40%{transform:translateY(-24px) rotate(${turn})}64%{transform:translateY(-3px)}80%,100%{transform:none}`,
});
/**
 * The brush (Dvija, 21 Dec): it turns bristles-down about its tip, dips into the red dab, then paints a Z on the paper up and left
 * of the palette and goes home. Tip at rest: 250, 91; each stop is a point less that. The Z's three strokes take time in step with
 * their lengths (70, 83, 70), linear, as the paint draws with them. The whole brush stays inside the tile.
 */
const DOWN = "rotate(-125deg)";
const brushPath =
  `0%{transform:none}12%{transform:translate(-120px,64px) ${DOWN}}16%{transform:translate(-123px,68px) ${DOWN}}20%{transform:translate(-120px,64px) ${DOWN}}` +
  `28%{transform:translate(-210px,-31px) ${DOWN};animation-timing-function:linear}39.9%{transform:translate(-140px,-31px) ${DOWN};animation-timing-function:linear}` +
  `54.1%{transform:translate(-210px,14px) ${DOWN};animation-timing-function:linear}66%{transform:translate(-140px,14px) ${DOWN}}` +
  "80%{transform:translate(4px,-4px) rotate(5deg)}90%,100%{transform:none}";
/** The paint: drawn in step with the brush, held, then fading. */
const strokeDraw = "0%,28%{stroke-dashoffset:224;animation-timing-function:linear}66%,100%{stroke-dashoffset:0}";
/** The paint shows at a quarter strength while it is drawn, holds, then fades. */
const paintShow = "0%,27.9%{opacity:0}28%,76%{opacity:.25}94%,100%{opacity:0}";
/** A spawned reaction, as on a live post: it pops out at the megaphone's upper lip (250, 115), where Dvija marked, drifts up and fades. `at` is where the
 * pill it copies sits, `dx`/`dy` the drift. */
const spawn = (at: [number, number], dx: number, dy: number, delay: number): Move => {
  const [x, y] = [250 - at[0], 115 - at[1]];
  return {
    delay,
    ms: 1000,
    ease: "cubic-bezier(0.25, 0.8, 0.35, 1)",
    frames: `0%{opacity:0;transform:translate(${x}px,${y}px) scale(.4)}18%{opacity:1;transform:translate(${x + dx * 0.25}px,${y + dy * 0.25}px) scale(1.05)}65%{opacity:1}100%{opacity:0;transform:translate(${x + dx}px,${y + dy}px) scale(.85)}`,
  };
};
/** One typed face on the coding badge, struck like a typewriter key: its first key at `a`%, its second at `b`%, cleared at `c`%.
 * Each character lands big and a little high, then settles. */
const strike = (at: number, c: number) =>
  `0%,${at - 0.1}%{opacity:0;transform:none}${at}%{opacity:1;transform:translateY(-7px) scale(1.6)}${at + 2.5}%{transform:translateY(1px) scale(.92)}${at + 4.5}%,${c - 0.1}%{opacity:1;transform:none}${c}%,100%{opacity:0;transform:none}`;
/** The second key just appears, no size change (Dvija, 21 Dec): the badge's pulse and the colour change carry that beat. */
const appear = (at: number, c: number) => `0%,${at - 0.1}%{opacity:0}${at}%,${c - 0.1}%{opacity:1}${c}%,100%{opacity:0}`;
const typing = (i: number, a: number, b: number, c: number): Record<string, Move> => ({
  [`f${i}a`]: { ease: "ease-out", frames: strike(a, c) },
  [`f${i}b`]: { ease: "linear", frames: appear(b, c) },
});
/** The badge pops once per face, on the second key, as its colour changes; the first key only types. */
const KEYS = [[14, 24], [42, 52], [70, 80], [91, 96]];
const badgeJolts =
  "0%{transform:none}" +
  KEYS.map(([, b]) => `${b - 0.1}%{transform:none}${b}%{transform:scale(1.28)}${b + 4}%{transform:none}`).join("") +
  "100%{transform:none}";
/** The meme's shared beat: `up` at 14% and 42%, `down` at 28% and 56%, rest by 72%. */
const beat = (up: string, down: string) =>
  `0%{transform:none}14%{transform:${up}}28%{transform:${down}}42%{transform:${up}}56%{transform:${down}}72%,100%{transform:none}`;
/** A placed pill: a pop, off up with the stream and gone, then back into its place with a bounce. */
const pillsAway: Move = {
  ms: 1850,
  frames: "0%{opacity:1;transform:none}8%{opacity:1;transform:scale(1.15)}36%{opacity:0;transform:translate(30px,-70px) scale(.8)}74%{opacity:0;transform:translateY(18px) scale(.4)}88%{opacity:1;transform:translateY(-3px) scale(1.06)}100%{opacity:1;transform:none}",
};
/** The turning block's frames: each shows for its slice of a quarter turn, the quarter looped four times. */
const spinSteps = (delay: number, quarter: number): Record<string, Move> =>
  Object.fromEntries(
    Array.from({ length: SPIN_FRAMES }, (_, f) => {
      const [a, b] = [(f / SPIN_FRAMES) * 100, ((f + 1) / SPIN_FRAMES) * 100];
      const frames = `0%{opacity:0}${f ? `${a - 0.01}%{opacity:0}` : ""}${a}%,${b - 0.01}%{opacity:1}${b}%,100%{opacity:0}`;
      return [`spin-${f}`, { delay, ms: quarter, count: 4, fill: "none", ease: "linear", frames }];
    }),
  );
/** Where the three pills sit (their centres). */
// Dvija moved the bell and heart (Figma 401:8613, 21 Dec): the bell to the top right, the heart up above the horn.
const PILL_AT: Record<"heart" | "like" | "bell", [number, number]> = { heart: [224, 54], like: [253, 157], bell: [299, 92] };
/** The pen over the play button, and pressing it. */
const PEN = "translate(32px,-58px)";
const PEN_DOWN = "translate(27px,-53px)";

/**
 * Each icon's act (Dvija's notes, 21 Dec): its parts move on their own and the rest holds still. `ms` is the act's length, `whole`
 * an optional move of the icon as one, `idle` moves that run all the time (the flame flickering, the cursor blinking). The parts are
 * marked in parts.ts.
 */
const ACTS: Record<IconKey, { name: string; ms: number; loop?: boolean; whole?: string; parts: Record<string, Move>; idle?: Record<string, Move> }> = {
  design: {
    name: "The brush dips in the red and paints a Z on the paper",
    ms: 2800,
    parts: {
      brush: { origin: "85% 0%", frames: brushPath },
      stroke: { ease: "linear", sel: " path", frames: strokeDraw },
      paint: { ease: "linear", frames: paintShow },
    },
  },
  startup: {
    name: "The flame flares",
    ms: 1400,
    parts: {
      flame: {
        origin: "88% 8%",
        frames: "0%{transform:none}12%{transform:scale(1.22) rotate(-5deg)}24%{transform:scale(.92) rotate(3deg)}36%{transform:scale(1.18) rotate(-3deg)}50%{transform:scale(.95) rotate(4deg)}64%{transform:scale(1.1) rotate(-2deg)}80%,100%{transform:none}",
      },
    },
    idle: {
      flame: {
        origin: "88% 8%",
        ms: 900,
        ease: "ease-in-out",
        frames: "0%,100%{transform:none;opacity:1}25%{transform:scale(1.07) rotate(-3deg);opacity:.92}50%{transform:scale(.95) rotate(2deg);opacity:1}75%{transform:scale(1.05) rotate(3deg);opacity:.95}",
      },
    },
  },
  meme: {
    name: "The face laughs twice, the pill hands rising with each laugh",
    ms: 1800,
    // Every part keeps the same beats: up at 14% and 42% (the face lifts, the mouth opens, both hands rise), down at 28% and 56%.
    parts: {
      face: { origin: "50% 100%", frames: beat("translateY(-3px)", "translateY(1px)") },
      mouth: { origin: "50% 0%", frames: beat("scaleY(1.14)", "scaleY(.82)") },
      "pill-a": { frames: beat("translate(4px,-7px) rotate(10deg)", "translate(-1px,2px) rotate(-3deg)") },
      "pill-b": { frames: beat("translate(-4px,-7px) rotate(-10deg)", "translate(1px,2px) rotate(3deg)") },
    },
  },
  finance: {
    name: "The coins flip up and the notes flutter",
    ms: 1500,
    parts: {
      "coin-a": { ...coinFlip, delay: 0 },
      "coin-b": { ...coinFlip, delay: 140 },
      "coin-c": { ...coinFlip, delay: 280 },
      "bill-a": { frames: "0%{transform:none}28%{transform:translate(-6px,-4px) rotate(-4deg)}56%{transform:translate(2px,0) rotate(1.5deg)}78%,100%{transform:none}" },
      "bill-b": { ...billFlutter, delay: 60 },
      "bill-c": { ...billFlutter, delay: 60 },
    },
  },
  chat: {
    name: "One bubble speaks, then the other answers",
    ms: 1500,
    parts: {
      back: {
        origin: "82% 95%",
        frames: "0%{transform:none}10%{transform:scale(.9,.94)}24%{transform:scale(1.08) rotate(-3deg)}36%{transform:scale(.98)}46%{transform:none}70%{transform:translateY(-3px) scale(1.04)}82%,100%{transform:none}",
      },
      front: {
        origin: "8% 96%",
        frames: "0%,30%{transform:none}40%{transform:scale(.88,.92)}54%{transform:scale(1.12) rotate(4deg)}66%{transform:scale(.97)}76%,100%{transform:none}",
      },
    },
  },
  marketing: {
    name: "The megaphone shouts and reactions stream out, as on a live post",
    ms: 2000,
    parts: {
      horn: {
        origin: "30% 70%",
        frames: "0%{transform:none}10%{transform:translate(-4px,3px) rotate(-3deg)}20%{transform:scale(1.05) rotate(1deg)}30%{transform:none}40%{transform:scale(1.05) rotate(1deg)}50%{transform:none}60%{transform:scale(1.05) rotate(1deg)}72%,100%{transform:none}",
      },
      // The three placed pills go with the stream, then pop back into place as it ends.
      bell: { ...pillsAway, delay: 140 },
      like: { ...pillsAway, delay: 70 },
      heart: { ...pillsAway, delay: 0 },
      "s-heart-1": spawn(PILL_AT.heart, 30, -80, 120),
      "s-like-1": spawn(PILL_AT.like, 70, -45, 260),
      "s-heart-2": spawn(PILL_AT.heart, 10, -90, 420),
      "s-bell-1": spawn(PILL_AT.bell, 45, -60, 560),
      "s-like-2": spawn(PILL_AT.like, 45, -85, 720),
      "s-heart-3": spawn(PILL_AT.heart, 65, -55, 880),
    },
  },
  web3: {
    name: "The green block turns on its axis, drops into the stack's empty spot, and the finished cube comes to the middle",
    ms: 3200,
    // Its act ends where it begins, so the runs join up on the card's loop.
    loop: true,
    // With the green block in its spot the big cube sits 3 left of and 5 below the tile's middle (in the drawing's 367): move it over.
    whole: "0%,50%{transform:none}58%,74%{transform:translate(.8%,-1.4%) scale(1.05)}84%,100%{transform:none}",
    parts: {
      // Over the gap (its middle is 21.5 left of and 32.7 below the green block's), down into it, where it swaps for the fitted block
      // in the same greens; then it lifts out, crossing back to its own drawing on the way, and floats home to just where it rests, so
      // the act ends as it began and loops.
      cube: {
        frames: "0%{transform:none;opacity:1}6%{transform:translateY(-10px)}36%{transform:translateY(-14px)}44%{transform:translate(-21.5px,8px)}50%{transform:translate(-21.5px,32.7px);opacity:1}50.5%,72%{opacity:0}72%{transform:translate(-21.5px,32.7px)}78%{opacity:1}84%{transform:translate(-8px,-8px)}92%{transform:translate(1px,2px)}100%{transform:none;opacity:1}",
      },
      fit: { ease: "linear", frames: "0%,50%{opacity:0}50.5%,72%{opacity:1}78%,100%{opacity:0}" },
      // The drawn block hides while the turning one shows: one full turn, 8% to 36% of the act, as four quarter turns.
      solid: { ease: "linear", frames: "0%,7.9%{opacity:1}8%,35.9%{opacity:0}36%,100%{opacity:1}" },
      ...spinSteps(3200 * 0.08, (3200 * 0.28) / 4),
    },
  },
  coding: {
    name: "The badge types three faces like a typewriter, one key at a time, changing colour on each second key",
    ms: 4200,
    parts: {
      badge: { ease: "ease-out", frames: badgeJolts },
      pill: {
        sel: " circle",
        ease: "linear",
        frames: "0%,23.9%{fill:#65B4FF}24%,51.9%{fill:#65D465}52%,79.9%{fill:#FFBB00}80%,95.9%{fill:#FF737A}96%,100%{fill:#65B4FF}",
      },
      // The resting face (flipped to read eyes-then-mouth as the others do) is backspaced away, mouth then eyes, and at the end typed
      // back the same way, turning the badge blue on its second key: the act ends just as it rests, so it loops.
      "face-0": { ease: "linear", rest: "transform: scaleX(-1);", frames: "0%,100%{opacity:1}" },
      k0b: {
        ease: "linear",
        frames: "0%,3.9%{opacity:1}4%,95.9%{opacity:0}96%,100%{opacity:1}",
      },
      k0a: {
        ease: "ease-out",
        frames: "0%,7.9%{opacity:1;transform:none}8%,90.9%{opacity:0;transform:none}91%{opacity:1;transform:translateY(-7px) scale(1.6)}93.5%{transform:translateY(1px) scale(.92)}95.5%,100%{opacity:1;transform:none}",
      },
      ...typing(1, 14, 24, 36),
      ...typing(2, 42, 52, 64),
      ...typing(3, 70, 80, 88),
    },
    idle: { cursor: { ms: 1100, ease: "steps(1, end)", frames: "0%,50%{opacity:1}51%,100%{opacity:0}" } },
  },
  video: {
    name: "The pen taps play and it turns to pause, taps again and it plays",
    ms: 2400,
    parts: {
      pen: {
        frames: `0%{transform:none}18%,22%{transform:${PEN}}25%{transform:${PEN_DOWN}}30%,44%{transform:${PEN}}49%{transform:${PEN_DOWN}}54%,60%{transform:${PEN}}80%{transform:translate(-3px,3px)}90%,100%{transform:none}`,
      },
      button: { frames: "0%,23%{transform:none}25%{transform:scale(.92)}29%,47%{transform:none}49%{transform:scale(.92)}53%,100%{transform:none}" },
      play: { ease: "linear", frames: "0%,24.9%{opacity:1}25%,48.9%{opacity:0}49%,100%{opacity:1}" },
      pause: { ease: "linear", frames: "0%,24.9%{opacity:0}25%,48.9%{opacity:1}49%,100%{opacity:0}" },
    },
  },
  wallet: {
    name: "The wallet squeezes and springs open, and the notes and coins jump",
    ms: 1400,
    whole: "0%{transform:none}14%{transform:scale(.86,1.08) rotate(-4deg)}30%{transform:scale(1.14,.9) rotate(3deg)}44%{transform:scale(.96,1.05) translateY(-6%)}58%{transform:scale(1.03,.97)}72%,100%{transform:none}",
    parts: {
      "bill-a": { ...billRise("4deg"), delay: 120 },
      "bill-b": { ...billRise("-3deg"), delay: 180 },
      "bill-c": { ...billRise("-5deg"), delay: 240 },
      "bill-d": { ...billRise("3deg"), delay: 300 },
      "coin-a": { ...coinFlip, delay: 200, ms: 1100 },
      "coin-b": { ...coinFlip, delay: 300, ms: 1100 },
      "coin-c": { ...coinFlip, delay: 380, ms: 1000 },
    },
  },
};

/** The keyframes and rules for every act, its parts and the idle moves. */
const actCss = Object.entries(ACTS)
  .map(([k, a]) => {
    const at = `.ix-act[data-k="${k}"]`;
    const out: string[] = [];
    if (a.whole) out.push(`@keyframes ix-${k} { ${a.whole} }`, `[data-acting] ${at} { animation: ix-${k} ${a.ms}ms ${SNAP} both; }`);
    for (const [p, m] of Object.entries(a.parts)) {
      out.push(`@keyframes ix-${k}-${p} { ${m.frames} }`);
      out.push(`[data-acting] ${at} [data-p="${p}"]${m.sel ?? ""} { animation: ix-${k}-${p} ${m.ms ?? a.ms}ms ${m.ease ?? SNAP} ${m.delay ?? 0}ms ${m.count ?? 1} ${m.fill ?? "both"}; }`);
      if (m.rest) out.push(`${at} [data-p="${p}"] { ${m.rest} }`);
      if (m.origin) out.push(`${at} [data-p="${p}"] { transform-origin: ${m.origin}; }`);
    }
    for (const [p, m] of Object.entries(a.idle ?? {})) {
      out.push(`@keyframes ix-${k}-${p}-idle { ${m.frames} }`);
      out.push(`${at} [data-p="${p}"] { animation: ix-${k}-${p}-idle ${m.ms}ms ${m.ease ?? "ease-in-out"} infinite; }`);
      if (m.origin) out.push(`${at} [data-p="${p}"] { transform-origin: ${m.origin}; }`);
    }
    return out.join("\n");
  })
  .join("\n");

export const css = `
.ix-art { display: block; width: 100%; height: auto; overflow: visible; }
/* The icon at rest: a slow bob and sway. */
.ix-bob { animation: ix-bob 3.4s ease-in-out infinite alternate; animation-delay: var(--d, 0ms); }
@keyframes ix-bob { from { transform: translateY(2.5%) rotate(-1.4deg); } to { transform: translateY(-3%) rotate(1.4deg); } }
/* The act runs on the layer under the bob, so the two add up. Moving parts turn about their own middle unless told otherwise. */
.ix-act { transform-origin: 50% 62%; }
.ix-act [data-p] { transform-box: fill-box; transform-origin: 50% 50%; }
${actCss}
@media (prefers-reduced-motion: reduce) { .ix-bob, .ix-act, .ix-act [data-p], .ix-act [data-p] * { animation: none !important; } }

/* A card per icon: the icon large on a rounded panel of its own tile colour, as the stickers' singles sit on a pastel. */
.ix-card { position: relative; display: grid; place-items: center; width: 100%; padding: 12% 0; user-select: none; -webkit-tap-highlight-color: transparent; cursor: pointer; }
.ix-bg { position: absolute; inset: 0; border-radius: 20px; background: var(--tile); pointer-events: none; }
.ix-card .ix-stage { position: relative; width: min(340px, 72%); }
/* The icon's name, always shown at the card's foot (Dvija, 21 Dec). */
.ix-card .ix-name { position: absolute; left: 20px; bottom: 16px; font: 500 12px/1 "DM Sans", system-ui, sans-serif; color: #585959; }
.ix-card:focus-visible { outline: none; }
.ix-card:focus-visible .ix-bg { box-shadow: 0 0 0 2px #2C98FF; }

/* The reel: all ten in a 5 x 2 grid on a light ground. */
.ix-reel { width: 100%; border-radius: 20px; background: ${WHITE.base}; padding: 5%; box-sizing: border-box; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 3%; }
.ix-tile { aspect-ratio: 1; border-radius: 16%; background: var(--tile); display: grid; place-items: center; }
.ix-tile .ix-stage { width: 84%; }
.ix-live, .ix-live > .ix-act { display: block; }
`;

/** Each icon's markup with its moving parts marked, done once. */
const TAGGED = Object.fromEntries(ICONS.map((a) => [a.key, tagParts(a.key, a.svg)])) as Record<IconKey, string>;

/** One icon, as drawn in Figma. Ids are prefixed per instance, so two of the same icon never share a filter or gradient. */
export const Icon = memo(function Icon({ k, label }: { k: IconKey; label?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const html = useMemo(() => TAGGED[k].split(`${k}-`).join(`${uid}${k}-`), [k, uid]);
  return (
    <svg className="ix-art" viewBox={`0 0 ${ICON_BOX} ${ICON_BOX}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {/* fill="none" as on Figma's exported <svg>: shapes with only a stroke must not fall back to black. */}
      <g fill="none" dangerouslySetInnerHTML={{ __html: html }} />
    </svg>
  );
});

/** The icon bobbing, with its act layered under the bob. */
function Moving({ k, d = 0, label }: { k: IconKey; d?: number; label?: string }) {
  return (
    <div className="ix-stage">
      <div className="ix-bob" style={{ ["--d" as string]: `${d}ms` } as CSSProperties}>
        <div className="ix-act" data-k={k}>
          <Icon k={k} label={label} />
        </div>
      </div>
    </div>
  );
}

/** Plays an act once: on for its length, then off, so the next hover can start it again. */
function useAct(ms: number, loop = false) {
  const [on, setOn] = useState(false);
  const t = useRef(0);
  const busy = useRef(false);
  // While the pointer stays on a looping card, each run starts the next (the cube's act ends where it begins, so runs join up).
  const held = useRef(false);
  useEffect(() => () => window.clearTimeout(t.current), []);
  const play = () => {
    if (busy.current) return;
    busy.current = true;
    setOn(true);
    t.current = window.setTimeout(() => {
      setOn(false);
      busy.current = false;
      // Off for a frame so the animations reset, then on again.
      if (loop && held.current) requestAnimationFrame(() => requestAnimationFrame(() => held.current && play()));
    }, ms);
  };
  const hold = (h: boolean) => {
    held.current = h;
    if (h) play();
  };
  return [on, play, hold] as const;
}

/** The pause between one run of a card's act and the next. */
const REST_MS = 1400;

/** One icon's card: large on its tile colour, bobbing, acting on a gentle loop by itself (Dvija, 21 Dec: no hover needed). It acts,
 * rests a beat, acts again; only while on screen, and never for anyone who asks for reduced motion. */
function Single({ k }: { k: IconKey }) {
  const art = ICONS.find((a) => a.key === k)!;
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = false;
    let t = 0;
    const run = () => {
      if (!seen) return;
      setOn(true);
      t = window.setTimeout(() => {
        setOn(false);
        t = window.setTimeout(run, REST_MS);
      }, ACTS[k].ms);
    };
    const io = new IntersectionObserver(([e]) => {
      const was = seen;
      seen = e.isIntersecting;
      // Coming into view starts the loop after a short beat; leaving lets the current run finish and stops there.
      if (seen && !was) {
        window.clearTimeout(t);
        t = window.setTimeout(run, 400);
      }
    });
    if (ref.current) io.observe(ref.current);
    return () => {
      window.clearTimeout(t);
      io.disconnect();
    };
  }, [k]);
  return (
    <div ref={ref} className="ix-card" data-acting={on || undefined} role="img" aria-label={`${art.name} icon: ${ACTS[k].name.toLowerCase()}`} style={{ ["--tile" as string]: art.tile } as CSSProperties}>
      <style>{css}</style>
      <div className="ix-bg" />
      <Moving k={k} />
      <span className="ix-name">{art.name}</span>
    </div>
  );
}

/** An icon for the use-case scenes: no bob, it acts each time `go` changes to a new number (0 leaves it still). */
export function LiveIcon({ k, go }: { k: IconKey; go: number }) {
  const [on, play] = useAct(ACTS[k].ms);
  useEffect(() => {
    if (go) play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);
  return (
    <span className="ix-live" data-acting={on || undefined}>
      <span className="ix-act" data-k={k}>
        <Icon k={k} />
      </span>
    </span>
  );
}

/** The reel: all ten, each acting in turn, a wave across the grid, then a rest; on loop. */
export function Reel({ cols = 5, keys = ICONS.map((a) => a.key) }: { cols?: number; keys?: IconKey[] }) {
  const [n, setN] = useState(-1);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A new icon starts every 650 ms (the acts now run 1.4 to 4 s, parts moving on their own), so a few overlap; after the tenth, a
    // beat before the wave starts again.
    let i = 0;
    const t = window.setInterval(() => {
      setN(i % (keys.length + 3) < keys.length ? i % (keys.length + 3) : -1);
      i++;
    }, 650);
    return () => window.clearInterval(t);
  }, [keys.length]);
  return (
    <div className="ix-reel" role="img" aria-label="The icons on their tiles, each acting out its topic in turn" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      <style>{css}</style>
      {keys.map((k, i) => (
        <Acting key={k} k={k} go={n === i} d={-((i * 517) % 3400)} />
      ))}
    </div>
  );
}

/** A reel tile: acts each time `go` turns on. */
function Acting({ k, go, d }: { k: IconKey; go: boolean; d: number }) {
  const [on, play] = useAct(ACTS[k].ms);
  useEffect(() => {
    if (go) play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);
  const art = ICONS.find((a) => a.key === k)!;
  return (
    <div className="ix-tile" data-acting={on || undefined} style={{ ["--tile" as string]: art.tile } as CSSProperties}>
      <Moving k={k} d={d} />
    </div>
  );
}

/** The Playground grid's cover: nine of the icons three across, bobbing and acting in turn, on the card's 4:5. */
export default function IconsCover({ active: _active }: { active?: boolean }) {
  return (
    <span style={{ display: "grid", alignContent: "center", width: "100%", height: "100%", background: WHITE.base }}>
      <Reel cols={3} keys={COVER} />
    </span>
  );
}
const COVER: IconKey[] = ["design", "startup", "meme", "finance", "chat", "marketing", "web3", "coding", "video"];

export const DesignCard = () => <Single k="design" />;
export const StartupCard = () => <Single k="startup" />;
export const MemeCard = () => <Single k="meme" />;
export const FinanceCard = () => <Single k="finance" />;
export const ChatCard = () => <Single k="chat" />;
export const MarketingCard = () => <Single k="marketing" />;
export const Web3Card = () => <Single k="web3" />;
export const CodingCard = () => <Single k="coding" />;
export const VideoCard = () => <Single k="video" />;
export const WalletCard = () => <Single k="wallet" />;

export const ReelCard = () => <Reel />;
