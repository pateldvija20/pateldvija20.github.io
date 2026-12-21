import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { ICONS, type IconKey } from "./art";
import { LiveIcon, css as iconCss } from "./Icons";
import { DECO, DECO_BOX } from "./deco";
import { BLACK, LIGHT_GREY, WHITE } from "../../../shades";

/**
 * The Icons page's use cases (Dvija, 21 Dec): the icons at work in made-up product UI, mixed in among the icon cards. Each scene loops
 * gently on its own, like a quiet screen recording: a social post, a desktop dashboard, a row of community cards, and a phone's
 * topic picker. The icons in them act just as on their own cards, and support the screen rather than being its subject. Names, numbers and copy are placeholders.
 *
 * Sized by container units, so each scene scales with its card; a scene only steps while it is on screen, and holds still for anyone
 * who asks for reduced motion.
 */

const tile = (k: IconKey) => ICONS.find((a) => a.key === k)!.tile;
const BLUE = "#2C98FF";
const INK = LIGHT_GREY.base;
const SOFT = LIGHT_GREY[30];
const LINE = BLACK[0];

/** A scene's beat: steps 0..n-1 every `ms`, round and round, only while the scene is in view. */
function useLoop(n: number, ms: number) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    if (ref.current) io.observe(ref.current);
    const t = window.setInterval(() => seen && setI((x) => (x + 1) % n), ms);
    return () => {
      window.clearInterval(t);
      io.disconnect();
    };
  }, [n, ms]);
  return [i, ref] as const;
}

const sceneCss = `
.sc { container-type: inline-size; width: 100%; font-family: "DM Sans", system-ui, sans-serif; color: ${INK}; user-select: none; }
.sc * { box-sizing: border-box; }
.sc-ground { position: relative; width: 100%; border-radius: 20px; overflow: hidden; display: grid; place-items: center; }
.sc-icon { display: block; flex: none; }
.sc-icon svg { display: block; width: 100%; height: auto; }

/* Social: an event announcement; the icons only support it (the post's author, an Event tag, the reactions). */
.sc-social .sc-ground { aspect-ratio: 1; background: ${tile("marketing")}; }
.sc-post { width: 76%; background: ${WHITE[0]}; border-radius: 4cqw; padding: 3.2cqw; box-shadow: 0 1cqw 4cqw rgb(40 28 18 / .08); position: relative; }
.sc-post header { display: flex; align-items: center; gap: 2cqw; margin-bottom: 2.4cqw; }
.sc-ava { width: 7cqw; height: 7cqw; border-radius: 50%; display: grid; place-items: center; flex: none; }
.sc-ava .sc-icon { width: 120%; }
.sc-name { font-size: 2.8cqw; font-weight: 600; line-height: 1.2; }
.sc-meta { font-size: 2.2cqw; color: ${SOFT}; }
.sc-tag { margin-left: auto; display: inline-flex; align-items: center; gap: .6cqw; padding: .4cqw 1.6cqw .4cqw .4cqw; border-radius: 99px; background: ${tile("marketing")}; font-size: 2cqw; font-weight: 600; color: #E2525A; }
.sc-tag .sc-icon { width: 5cqw; }
.sc-poster { position: relative; border-radius: 2.6cqw; aspect-ratio: 16 / 10; background: ${tile("design")}; border: 1px solid #FFE3EB; overflow: hidden; padding: 4cqw; display: flex; flex-direction: column; justify-content: flex-end; }
.sc-poster-art { position: absolute; right: -8%; top: 50%; width: 74%; aspect-ratio: 1; transform: translateY(-50%); display: grid; place-items: center; }
.sc-poster-art > * { grid-area: 1 / 1; }
.sc-poster-art .sc-deco { width: 100%; }
.sc-poster-art .sc-icon { width: 66%; position: relative; }
.sc-poster small { font-size: 1.9cqw; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #E2525A; }
.sc-poster strong { font-size: 6.4cqw; font-weight: 700; line-height: 1; margin: .8cqw 0 1.2cqw; letter-spacing: -.01em; }
.sc-poster span { font-size: 2.2cqw; color: ${SOFT}; }
.sc-caption { font-size: 2.4cqw; line-height: 1.4; margin-top: 2.2cqw; }
.sc-bar { display: flex; gap: 4cqw; align-items: center; margin-top: 1.8cqw; font-size: 2.4cqw; color: ${SOFT}; }
.sc-bar span { display: inline-flex; align-items: center; gap: 1.1cqw; }
.sc-bar svg { width: 3.2cqw; height: 3.2cqw; }
.sc-count { display: inline-block; font-variant-numeric: tabular-nums; }
.sc-count[data-up] { animation: sc-pop 500ms cubic-bezier(.2,.9,.3,1); color: #FF737A; }
@keyframes sc-pop { 40% { transform: scale(1.3); } }
.sc-floats { position: absolute; inset: 0; pointer-events: none; }
.sc-float { position: absolute; bottom: 16%; width: 5.4cqw; height: 5.4cqw; border-radius: 50%; background: #FF737A; display: grid; place-items: center; animation: sc-float 1500ms cubic-bezier(.25,.8,.35,1) both; }
.sc-float svg { width: 55%; height: 55%; }
@keyframes sc-float { 0% { opacity: 0; transform: translateY(0) scale(.4); } 20% { opacity: 1; transform: translateY(-4cqw) scale(1); } 100% { opacity: 0; transform: translate(var(--dx), -34cqw) scale(.85); } }
.sc-comment { display: flex; align-items: center; gap: 1.8cqw; margin-top: 2cqw; padding-top: 2cqw; border-top: 1px solid ${LINE}; font-size: 2.4cqw; transition: opacity 400ms ease, transform 500ms cubic-bezier(.2,.9,.3,1); }
.sc-comment[data-off] { opacity: 0; transform: translateY(2cqw); }
.sc-comment b { font-weight: 600; margin-right: 1cqw; }

/* Dashboard: a desktop app. */
.sc-dash .sc-ground { aspect-ratio: 16 / 9; background: ${tile("finance")}; }
.sc-win { width: 90%; height: 86%; background: ${WHITE[0]}; border-radius: 1.6cqw; box-shadow: 0 .6cqw 2.4cqw rgb(40 28 18 / .08); display: grid; grid-template-columns: 19% 1fr; overflow: hidden; }
.sc-side { background: ${WHITE.base}; border-right: 1px solid ${LINE}; padding: 2cqw 1.2cqw; display: flex; flex-direction: column; gap: .4cqw; }
.sc-logo { font-size: 1.6cqw; font-weight: 700; margin: 0 0 1.4cqw .8cqw; }
.sc-nav { display: flex; align-items: center; gap: .9cqw; padding: .5cqw .8cqw; border-radius: .9cqw; font-size: 1.2cqw; color: ${SOFT}; transition: background 300ms ease, color 300ms ease; }
.sc-nav .sc-icon { width: 2.5cqw; }
.sc-nav[data-on] { background: ${WHITE[0]}; color: ${INK}; box-shadow: 0 .2cqw .8cqw rgb(40 28 18 / .07); }
.sc-main { padding: 2cqw 2.4cqw; display: grid; grid-template-rows: auto auto 1fr; gap: 1.4cqw; position: relative; min-height: 0; }
.sc-h1 { font-size: 1.9cqw; font-weight: 600; }
.sc-sub { font-size: 1.15cqw; color: ${SOFT}; margin-top: .3cqw; }
.sc-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.2cqw; }
.sc-stat { border: 1px solid ${LINE}; border-radius: 1.2cqw; padding: 1cqw 1.2cqw; display: flex; align-items: center; gap: 1.1cqw; }
.sc-stat .sc-tile { width: 4cqw; height: 4cqw; border-radius: 1cqw; display: grid; place-items: center; flex: none; }
.sc-stat .sc-icon { width: 4.2cqw; }
.sc-stat small { display: block; font-size: 1.05cqw; color: ${SOFT}; }
.sc-stat strong { display: block; font-size: 1.7cqw; font-weight: 600; font-variant-numeric: tabular-nums; }
.sc-panels { display: grid; grid-template-columns: 1.3fr 1fr; gap: 1.2cqw; min-height: 0; }
.sc-panel { border: 1px solid ${LINE}; border-radius: 1.2cqw; padding: 1.2cqw 1.4cqw; display: flex; flex-direction: column; gap: 1cqw; min-height: 0; }
.sc-ph { display: flex; align-items: baseline; gap: .8cqw; font-size: 1.25cqw; font-weight: 600; }
.sc-ph small { font-size: 1.05cqw; font-weight: 400; color: ${SOFT}; }
.sc-ph em { margin-left: auto; font-style: normal; font-size: 1.05cqw; font-weight: 600; color: #3FA94A; background: #E5F8E1; padding: .2cqw .8cqw; border-radius: 99px; }
.sc-bars { flex: 1; display: flex; align-items: flex-end; gap: 1.1cqw; min-height: 0; }
.sc-col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: .5cqw; font-size: .95cqw; color: ${SOFT}; }
.sc-col i { width: 100%; border-radius: .5cqw .5cqw .2cqw .2cqw; background: #C6EFBC; transition: height 900ms cubic-bezier(.2,.9,.3,1); }
.sc-col[data-hi] i { background: #83E083; }
.sc-col b { font-size: 1cqw; font-weight: 600; color: ${INK}; visibility: hidden; }
.sc-col[data-hi] b { visibility: visible; }
.sc-pie { flex: 1; display: grid; grid-template-columns: 50% 1fr; align-items: center; gap: 1.2cqw; min-height: 0; }
.sc-pie svg { width: 100%; height: auto; overflow: visible; }
.sc-pie circle { transition: stroke-width 400ms cubic-bezier(.2,.9,.3,1); }
.sc-legend { display: flex; flex-direction: column; gap: .3cqw; }
.sc-key { display: flex; align-items: center; gap: .7cqw; font-size: 1.05cqw; padding: .25cqw .5cqw; border-radius: .7cqw; transition: background 300ms ease; }
.sc-key .sc-icon { width: 2.4cqw; }
.sc-key i { width: .8cqw; height: .8cqw; border-radius: 50%; flex: none; }
.sc-key span { margin-left: auto; color: ${SOFT}; font-variant-numeric: tabular-nums; }
.sc-key[data-on] { background: ${WHITE.base}; }
.sc-toast { position: absolute; right: 2.4cqw; top: 1.8cqw; display: flex; align-items: center; gap: 1cqw; background: ${WHITE[0]}; border-radius: 1.2cqw; padding: .6cqw 1.4cqw .6cqw .6cqw; font-size: 1.15cqw; box-shadow: 0 .6cqw 2cqw rgb(40 28 18 / .14); transition: opacity 400ms ease, transform 500ms cubic-bezier(.2,.9,.3,1); }
.sc-toast .sc-icon { width: 3.2cqw; }
.sc-toast[data-off] { opacity: 0; transform: translateY(-1.2cqw); }

/* Topic cards: join a community. Each icon sits on its tile over the streaks and clouds from her concept tiles. */
.sc-cards .sc-ground { aspect-ratio: 2.2; background: ${tile("design")}; }
.sc-row { position: relative; width: 88%; display: grid; grid-template-columns: repeat(4, 1fr); gap: 2cqw; }
.sc-card { background: ${WHITE[0]}; border-radius: 2cqw; padding: 1.6cqw; display: flex; flex-direction: column; gap: 1cqw; box-shadow: 0 .4cqw 1.4cqw rgb(40 28 18 / .06); transition: transform 500ms cubic-bezier(.2,.9,.3,1), box-shadow 500ms ease; }
.sc-card[data-on] { transform: translateY(-1.6cqw); box-shadow: 0 1.6cqw 3.2cqw rgb(40 28 18 / .12); }
.sc-card .sc-tile { position: relative; border-radius: 1.4cqw; aspect-ratio: 1.3; display: grid; place-items: center; overflow: hidden; }
.sc-card .sc-tile > * { grid-area: 1 / 1; }
.sc-card .sc-icon { width: 62%; position: relative; }
.sc-card .sc-deco { width: 92%; }
.sc-card b { font-size: 1.6cqw; font-weight: 600; }
.sc-card small { font-size: 1.15cqw; color: ${SOFT}; margin-top: -.6cqw; }
.sc-join { align-self: flex-start; font-size: 1.2cqw; font-weight: 600; padding: .5cqw 1.4cqw; border-radius: 99px; border: 1px solid ${LINE}; color: ${INK}; transition: background 300ms ease, color 300ms ease, border-color 300ms ease; }
.sc-join[data-on] { background: ${BLUE}; border-color: ${BLUE}; color: ${WHITE[0]}; }
.sc-join[data-press] { animation: sc-press 300ms ease 520ms; }
@keyframes sc-press { 50% { transform: scale(.9); } }
/* The cursor glides from card to card: it hovers the tile (the card lifts and its icon acts), then clicks Join. */
.sc-cursor { position: absolute; width: 3.4cqw; transform: translate(-18%, -10%); transition: left 650ms cubic-bezier(.4,0,.2,1), top 650ms cubic-bezier(.4,0,.2,1), opacity 300ms ease; pointer-events: none; filter: drop-shadow(0 .3cqw .5cqw rgb(40 28 18 / .25)); z-index: 2; }
.sc-cursor svg { display: block; width: 100%; height: auto; }
.sc-cursor svg[data-click] { animation: sc-click 300ms ease 520ms; transform-origin: 20% 10%; }
@keyframes sc-click { 50% { transform: scale(.8); } }
/* The decoration drifts a touch, slower than the icon's bob, so the tile reads as one small illustration. */
.sc-deco { display: block; height: auto; overflow: visible; animation: sc-drift 6s ease-in-out infinite alternate; animation-delay: var(--d, 0ms); }
@keyframes sc-drift { from { transform: translateX(-2.5%); } to { transform: translateX(2.5%); } }


/* Phone: one screen, the topic picker. The icons act as they are picked; once three are in, it clears and starts over. Sized by the
   ground (--pu: a hundredth of its height, or of a width that still fits the phone), so it fills a square card or the tall one. */
.sc-phone { height: 100%; display: flex; }
.sc-phone .sc-ground { container-type: size; --pu: min(1cqh, 2.1cqw); flex: 1; min-height: 100cqw; background: ${tile("coding")}; }
.sc-device { position: relative; height: calc(82 * var(--pu)); aspect-ratio: 9 / 18.5; background: ${BLACK[50]}; border-radius: calc(6 * var(--pu)); padding: calc(1.4 * var(--pu)); box-shadow: 0 calc(1.4 * var(--pu)) calc(4 * var(--pu)) rgb(40 28 18 / .14); }
.sc-screen { position: relative; width: 100%; height: 100%; background: ${WHITE[0]}; border-radius: calc(4.8 * var(--pu)); overflow: hidden; }
.sc-screen h4 { position: absolute; left: 8%; top: 9%; margin: 0; font-size: calc(3.4 * var(--pu)); font-weight: 600; line-height: 1.15; width: 84%; }
.sc-screen p { position: absolute; left: 8%; top: 19%; margin: 0; font-size: calc(2.1 * var(--pu)); color: ${SOFT}; font-variant-numeric: tabular-nums; }
.sc-chip { position: absolute; width: 39.5%; height: 15.6%; transform: translate(-50%, -50%); border: 1px solid ${LINE}; background: var(--rest-bg); border-radius: calc(3 * var(--pu)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; padding: calc(1.2 * var(--pu)) calc(1 * var(--pu)); font-size: calc(1.6 * var(--pu)); line-height: 1.1; transition: border-color 250ms ease, background 250ms ease; }
/* The icon's box has air round its art, so pull the label up under the art itself. */
.sc-chip .sc-icon { width: calc(8.4 * var(--pu)); margin: calc(-1 * var(--pu)) 0 calc(-1.3 * var(--pu)); }
/* At rest each chip sits on its icon's pale tile colour; picked, it goes a shade deeper and presses once as the tap lands. */
.sc-chip[data-on] { background: var(--on-bg); border-color: var(--on-line); }
.sc-chip[data-press] { animation: sc-chip-press 380ms cubic-bezier(.3,.7,.4,1); }
@keyframes sc-chip-press { 0% { transform: translate(-50%, -50%) scale(1); } 40% { transform: translate(-50%, -50%) scale(.92); } 100% { transform: translate(-50%, -50%) scale(1); } }
.sc-cta { position: absolute; left: 8%; right: 8%; bottom: 6%; height: 8%; border-radius: 99px; display: grid; place-items: center; font-size: calc(2.2 * var(--pu)); font-weight: 600; background: ${LINE}; color: ${SOFT}; transition: background 300ms ease, color 300ms ease; }
.sc-cta[data-on] { background: ${BLUE}; color: ${WHITE[0]}; }

@media (prefers-reduced-motion: reduce) { .sc *, .sc *::before { animation: none !important; transition: none !important; } }
`;

function Scene({ name, label, children, at }: { name: string; label: string; children: ReactNode; at: Ref<HTMLDivElement> }) {
  return (
    <div className={`sc sc-${name}`} ref={at} role="img" aria-label={label}>
      <style>{iconCss + sceneCss}</style>
      <div className="sc-ground">{children}</div>
    </div>
  );
}

const Ic = ({ k, go = 0 }: { k: IconKey; go?: number }) => (
  <span className="sc-icon">
    <LiveIcon k={k} go={go} />
  </span>
);

const HEART = <svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
const BUBBLE = <svg viewBox="0 0 24 24" fill="none"><path d="M5 18.5V6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H9l-4 2.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
const FILLED = (d: string) => <svg viewBox="0 0 24 24"><path d={d} fill={WHITE[0]} /></svg>;
const REACT = [
  FILLED("M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"),
  FILLED("M7 11v9H4v-9h3Zm2 9V11l4-7c1.6 0 2.5 1.2 2.2 2.6L14.6 10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H9Z"),
];

/** One shade deeper than each pale tile, for the decoration drawn behind an icon. */
const DEEPER: Record<string, string> = { "#FFF9FB": "#FFE3EB", "#F6FBFF": "#E1EEFF", "#FFFBF1": "#FFEEC6", "#FAFFF9": "#DDF5D6" };

/** A shade deeper again, for a picked chip's border. */
const DEEPEST: Record<string, string> = { "#FFF9FB": "#FFC9D8", "#F6FBFF": "#BCDBFF", "#FFFBF1": "#FFDB86", "#FAFFF9": "#B5E8A9" };
/** The middle of each decoration's own shapes in its 1250 frame, so it can sit centred under an icon. */
const DECO_MID = { streak: [624, 687], clouds: [652, 605] } as const;
/** The middle of each icon's visible art in its 367 box (the design icon's hidden paint stroke left out); a tile nudges its icon by
 * the difference, so the art, not the box, sits in the tile's centre (Dvija, 21 Dec). */
const ART_MID: Partial<Record<IconKey, [number, number]>> = { design: [168, 175], chat: [174.5, 182.5], meme: [185, 184], web3: [185, 181.5] };
const centred = (k: IconKey): CSSProperties => {
  const [x, y] = ART_MID[k] ?? [183.5, 183.5];
  return { transform: `translate(${((183.5 - x) / 367) * 100}%, ${((183.5 - y) / 367) * 100}%)` };
};

/** The streaks or the clouds from her concept tiles, in a tile's deeper shade, centred on their own shapes (dots, ring and sparkles
 * dropped, Dvija 21 Dec). */
function Deco({ k, kind, delay = 0 }: { k: IconKey; kind: "streak" | "clouds"; delay?: number }) {
  const [mx, my] = DECO_MID[kind];
  return (
    <svg className="sc-deco" viewBox={`${mx - DECO_BOX / 2} ${my - DECO_BOX / 2} ${DECO_BOX} ${DECO_BOX}`} aria-hidden style={{ ["--d" as string]: `${delay}ms` } as CSSProperties}>
      {(kind === "streak" ? [DECO.streak] : DECO.clouds).map((d, n) => (
        <path key={n} d={d} fill={DEEPER[tile(k)] ?? LINE} />
      ))}
    </svg>
  );
}

/** Social: Design Club announces a sprint. The post is the poster and its caption; the icons support it: the club's avatar, the
 * Event tag's megaphone (it shouts as the post goes out), the palette on the poster, reactions floating up, a laughing comment. */
export function SocialScene() {
  const [i, at] = useLoop(4, 1700);
  return (
    <Scene name="social" label="A social post announcing a design sprint, with the icons as its avatar, event tag and reactions" at={at}>
      <div className="sc-post">
        <header>
          <span className="sc-ava" style={{ background: tile("design") }}>
            <Ic k="design" />
          </span>
          <span>
            <div className="sc-name">Design Club</div>
            <div className="sc-meta">@designclub · 2m</div>
          </span>
          <span className="sc-tag">
            <Ic k="marketing" go={i === 1 ? 1 : 0} />
            Event
          </span>
        </header>
        <div className="sc-poster">
          <span className="sc-poster-art">
            <Deco k="design" kind="streak" />
            <span className="sc-icon" style={centred("design")}>
              <LiveIcon k="design" go={i === 3 ? 1 : 0} />
            </span>
          </span>
          <small>Sat 14 Jan · 10 am</small>
          <strong>
            Design
            <br />
            Sprint
          </strong>
          <span>Studio 4 · open to all</span>
        </div>
        <div className="sc-caption">Our first sprint of the year. Bring a sketchbook and a friend.</div>
        <div className="sc-bar">
          <span>
            {HEART}
            <span className="sc-count" key={i >= 1 ? "up" : "rest"} data-up={i >= 1 || undefined}>
              {i >= 1 ? "284" : "279"}
            </span>
          </span>
          <span>
            {BUBBLE}
            <span className="sc-count">{i >= 2 ? 19 : 18}</span>
          </span>
        </div>
        <div className="sc-comment" data-off={i < 2 || undefined}>
          <span className="sc-ava" style={{ background: tile("meme"), width: "5.6cqw", height: "5.6cqw" }}>
            <Ic k="meme" go={i === 2 ? 1 : 0} />
          </span>
          <span>
            <b>sam.k</b>saving my spot
          </span>
        </div>
        <div className="sc-floats">
          {i === 1 &&
            [6, 14, 22, 30, 40].map((x, n) => (
              <span key={n} className="sc-float" style={{ left: `${x}%`, animationDelay: `${n * 160}ms`, ["--dx" as string]: `${(n % 2 ? 1 : -1) * 3}cqw` } as CSSProperties}>
                {REACT[n % 2]}
              </span>
            ))}
        </div>
      </div>
    </Scene>
  );
}

const NAV: [IconKey, string][] = [
  ["design", "Design"],
  ["startup", "Launches"],
  ["finance", "Finance"],
  ["chat", "Community"],
  ["coding", "Dev"],
  ["video", "Studio"],
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BARS = [
  [38, 52, 44, 60, 48, 70, 58],
  [42, 50, 56, 58, 62, 66, 74],
  [40, 58, 48, 64, 56, 72, 80],
];
/** Members by topic, in per cent; the slice colours follow each icon's accent. */
const SLICES: [IconKey, string, number, string][] = [
  ["design", "Design", 34, "#FF8FA8"],
  ["coding", "Coding", 28, "#2C98FF"],
  ["finance", "Finance", 22, "#83E083"],
  ["meme", "Meme", 16, "#FFC94A"],
];

/** Dashboard: the icons as nav, stat badges and the pie's legend. The selection walks down the nav, the bars move, the legend steps
 * through the topics (its slice swells), and a campaign toast pops. */
export function DashboardScene() {
  const [i, at] = useLoop(6, 1700);
  const pie = i % 4;
  const bars = BARS[i % 3];
  let from = 0;
  return (
    <Scene name="dash" label="A desktop dashboard using the icons as navigation, stat badges and a chart legend" at={at}>
      <div className="sc-win">
        <aside className="sc-side">
          <div className="sc-logo">Dashboard</div>
          {NAV.map(([k, name], n) => (
            <div key={k} className="sc-nav" data-on={i === n || undefined}>
              <Ic k={k} go={i === n ? i + 1 : 0} />
              {name}
            </div>
          ))}
        </aside>
        <main className="sc-main">
          <div>
            <div className="sc-h1">Good morning, Ana</div>
            <div className="sc-sub">Here's what moved today</div>
          </div>
          <div className="sc-stats">
            {(
              [
                ["finance", "Revenue", `$${(24812 + i * 137).toLocaleString("en-US")}`, 1],
                ["wallet", "Balance", `$${(9240 + i * 52).toLocaleString("en-US")}`, 3],
                ["startup", "Launches", String(12 + (i >= 5 ? 1 : 0)), 5],
              ] as [IconKey, string, string, number][]
            ).map(([k, label, value, beat]) => (
              <div key={k} className="sc-stat">
                <span className="sc-tile" style={{ background: tile(k) }}>
                  <Ic k={k} go={i === beat ? 1 : 0} />
                </span>
                <span>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </span>
              </div>
            ))}
          </div>
          <div className="sc-panels">
            <section className="sc-panel">
              <div className="sc-ph">
                Revenue <small>Last 7 days</small>
                <em>+{8 + (i % 3) * 2}%</em>
              </div>
              <div className="sc-bars" aria-hidden>
                {bars.map((h, n) => (
                  <div key={n} className="sc-col" data-hi={n === 6 || undefined}>
                    <b>${(h / 16).toFixed(1)}k</b>
                    <i style={{ height: `${h}%` }} />
                    {DAYS[n]}
                  </div>
                ))}
              </div>
            </section>
            <section className="sc-panel">
              <div className="sc-ph">
                Members <small>by topic</small>
              </div>
              <div className="sc-pie">
                <svg viewBox="0 0 42 42" aria-hidden>
                  {SLICES.map(([k, , p, c], n) => {
                    const off = 25 - from;
                    from += p;
                    return <circle key={k} cx="21" cy="21" r="15.9155" fill="none" stroke={c} strokeWidth={n === pie ? 8 : 5.5} strokeDasharray={`${p - 0.6} ${100.6 - p}`} strokeDashoffset={off} />;
                  })}
                </svg>
                <div className="sc-legend">
                  {SLICES.map(([k, name, p, c], n) => (
                    <div key={k} className="sc-key" data-on={n === pie || undefined}>
                      <Ic k={k} go={n === pie ? i + 1 : 0} />
                      <i style={{ background: c }} />
                      {name}
                      <span>{p}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
          <div className="sc-toast" data-off={!(i === 4 || i === 5) || undefined}>
            <span className="sc-tile" style={{ background: tile("marketing"), borderRadius: "1cqw" }}>
              <Ic k="marketing" go={i === 4 ? 1 : 0} />
            </span>
            Spring campaign is live
          </div>
        </main>
      </div>
    </Scene>
  );
}

const GROUPS: [IconKey, string, string, "streak" | "clouds"][] = [
  ["design", "Design Club", "12.4k members", "streak"],
  ["web3", "Web3 Builders", "5.6k members", "clouds"],
  ["meme", "Meme Lab", "21k members", "streak"],
  ["chat", "Night Owls", "3.2k members", "clouds"],
];

/** Where the cursor goes on the card row (in % of the row): card n's Join button. */
const COL = 25.57;
const onJoin = (n: number): [number, number] => [n * COL + 4.6, 87];

/** Topic cards: a cursor goes from Join to Join. As it reaches a card, the card lifts and its illustration plays by itself (Dvija,
 * 21 Dec: no need to point at the art); a beat later it clicks, and Join turns to Joined.
 * Once all four are in, it rests a beat and they reset. */
export function CardsScene() {
  const [i, at] = useLoop(10, 950);
  // 0 rest; for card n, step 1+2n arrives on its Join (card lifts, art plays), step 2+2n clicks it; 9 all joined.
  const n = i >= 1 && i <= 8 ? Math.floor((i - 1) / 2) : -1;
  const clicking = n >= 0 && i % 2 === 0;
  const joined = (c: number) => i >= 2 + 2 * c && i <= 9;
  const spot: [number, number] = n < 0 ? (i === 0 ? [104, 120] : [96, 112]) : onJoin(n);
  return (
    <Scene name="cards" label="Community cards using the icons; a cursor moves from card to card and clicks Join, each card lifting and its art playing as it arrives" at={at}>
      <div className="sc-row">
        {GROUPS.map(([k, name, members, kind], c) => (
          <div key={k} className="sc-card" data-on={n === c || undefined}>
            <span className="sc-tile" style={{ background: tile(k) }}>
              <Deco k={k} kind={kind} delay={c * -1500} />
              <span className="sc-icon" style={centred(k)}>
                <LiveIcon k={k} go={n === c && !clicking ? i : 0} />
              </span>
            </span>
            <b>{name}</b>
            <small>{members}</small>
            <span className="sc-join" key={n === c && clicking ? "press" : "rest"} data-on={joined(c) || undefined} data-press={(n === c && clicking) || undefined}>
              {joined(c) ? "Joined" : "Join"}
            </span>
          </div>
        ))}
        <span className="sc-cursor" style={{ left: `${spot[0]}%`, top: `${spot[1]}%`, opacity: n < 0 ? 0 : 1 }}>
          <svg key={i} viewBox="0 0 24 24" data-click={clicking || undefined}>
            <path d="M4 2.5 19.5 10.6l-6.6 1.9-3.3 6.4L4 2.5Z" fill={BLACK[50]} stroke={WHITE[0]} strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
    </Scene>
  );
}

/** Where the phone's chips sit on its screen (centres, in % of the screen): the same gap across and down (5% of its width), lined
 * up with the title and Continue. */
const CHIPS: [IconKey, string, number, number][] = [
  ["design", "Design", 27.75, 36],
  ["coding", "Coding", 72.25, 36],
  ["video", "Video", 27.75, 54],
  ["finance", "Finance", 72.25, 54],
  ["chat", "Community", 27.75, 72],
  ["wallet", "Wallet", 72.25, 72],
];
/** The picks, in order (chip numbers). */
const PICKS = [0, 1, 4];

/** Phone: one screen, the topic picker. Three interests are tapped in turn: each chip presses, fills with its icon's colour and its
 * icon acts, all on the tap; with three in, Continue lights. Then it clears and starts over. No next screen, no finger. */
export function PhoneScene() {
  const [i, at] = useLoop(5, 1300);
  // 0 rest; 1-3 the three picks; 4 all three in, Continue lit.
  const picked = PICKS.slice(0, Math.min(i, 3));
  const now = i >= 1 && i <= 3 ? PICKS[i - 1] : -1;
  return (
    <Scene name="phone" label="A phone's topic picker where three topics are picked by their icons" at={at}>
      <div className="sc-device">
        <div className="sc-screen">
          <h4>Pick your interests</h4>
          <p>Choose three · {picked.length} of 3</p>
          {CHIPS.map(([k, name, x, y], n) => (
            <div
              key={n === now ? `${k}-${i}` : k}
              className="sc-chip"
              style={{ left: `${x}%`, top: `${y}%`, ["--rest-bg" as string]: tile(k), ["--on-bg" as string]: DEEPER[tile(k)], ["--on-line" as string]: DEEPEST[tile(k)] } as CSSProperties}
              data-on={picked.includes(n) || undefined}
              data-press={n === now || undefined}
            >
              <Ic k={k} go={n === now ? i : 0} />
              {name}
            </div>
          ))}
          <div className="sc-cta" data-on={i === 4 || undefined}>
            Continue
          </div>
        </div>
      </div>
    </Scene>
  );
}
