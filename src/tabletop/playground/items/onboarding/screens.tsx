import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

/**
 * Cohort's four onboarding pictures (Dvija, 20 Dec; Figma 195:39239 and 399:8282). Layout, colours and art are the Figma
 * screens'; the words are a made-up learning community's. Each picture plays while its screen carries `is-on` (and its `on`
 * prop is true), and rests on its last frame without it.
 */

const A = "/assets/playground/onboarding";

/** Counts up every `every` ms while `on`, and goes back to 0 when the screen is left. */
function useTurn(on: boolean, every: number) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!on) {
      setTurn(0);
      return;
    }
    const t = setInterval(() => setTurn((n) => n + 1), every);
    return () => clearInterval(t);
  }, [on, every]);
  return turn;
}

function Me() {
  return (
    <span className="ob-me">
      <img src={`${A}/avatar-me-bg.jpg`} alt="" />
      <img src={`${A}/avatar-me.png`} alt="" />
    </span>
  );
}

/* ---------- 1 · Chat: rows roll down through the white spotlight; each spotlight card brings three reply pills at random spots ---------- */

type Row = {
  name: string;
  time: string;
  msg: string;
  av: { brand: string } | { src: string };
  verified?: boolean;
  count?: number;
  seen?: boolean;
  /** What you send back while this row is in the spotlight. */
  replies: [string, string, string];
};

const ROWS: Row[] = [
  {
    name: "Cohort team",
    verified: true,
    time: "15:41",
    msg: "Your first workshop starts tomorrow",
    count: 2,
    av: { brand: "C" },
    replies: ["Count me in!", "What time does it start?", "Can I bring a friend?"],
  },
  {
    name: "Kiran Rao",
    time: "3:41",
    msg: "Can you review my portfolio?",
    count: 1,
    av: { src: `${A}/avatar-toast.png` },
    replies: ["Sure, send it over!", "Love the case studies", "Call at 5 to go through it?"],
  },
  {
    name: "UX Study Group",
    time: "14:41",
    seen: true,
    msg: "Sharing the notes from today’s session",
    av: { src: `${A}/avatar-crowd.jpg` },
    replies: ["Thanks for the notes!", "See you next session", "Can we pair on Figma later?"],
  },
];

/**
 * Where a reply pill can sit, around the rows. Each spot has a band (how high it sits); the three pills on screen always
 * sit in different bands so they never overlap. The first three are Figma's.
 */
const SPOTS: { style: CSSProperties; side: "l" | "r"; band: number }[] = [
  { style: { left: 34, top: 101 }, side: "l", band: 0 },
  { style: { right: 34, top: 292 }, side: "r", band: 2 },
  { style: { right: 77, top: 405 }, side: "r", band: 4 },
  { style: { left: 30, top: 410 }, side: "l", band: 4 },
  { style: { right: 30, top: 108 }, side: "r", band: 0 },
  { style: { left: 20, top: 198 }, side: "l", band: 1 },
  { style: { right: 22, top: 360 }, side: "r", band: 3 },
];

/** A small seeded random, so a turn always picks the same spots (the loop replays the same each time). */
const rand = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const mod3 = (n: number) => ((n % 3) + 3) % 3;

const BANDS = [0, 1, 2, 3, 4];

/** Three spots for a turn, each in a different band so the pills never overlap. Turn 0 uses Figma's three. */
function spotsFor(turn: number) {
  if (turn === 0) return [0, 1, 2];
  const bands = [...BANDS].sort((x, y) => rand(turn * 7 + x) - rand(turn * 7 + y)).slice(0, 3);
  return bands.map((band, j) => {
    const options = SPOTS.map((_, i) => i).filter((i) => SPOTS[i].band === band);
    return options[Math.floor(rand(turn * 13 + j) * options.length)];
  });
}

export function ChatArt({ on }: { on: boolean }) {
  const turn = useTurn(on, 2600);
  // This turn's spotlight card brings its three replies; the last card's replies float away as it leaves.
  const turns = [turn - 1, turn].filter((t) => t >= 0);

  return (
    <div className={`ob-chat${turn === 0 ? " intro" : ""}`}>
      <div className="ob-rows">
        {ROWS.map((r, i) => {
          // Rows roll down a slot each turn; the bottom one goes round to the top. Slot 1 is the spotlight.
          const slot = (i + turn) % 3;
          // A new key each time a row goes round, so it mounts fresh at the top and fades in there.
          const round = Math.floor((i + turn) / 3);
          return (
            <div key={`${r.name}-${round}`} className={`ob-row-slot s${slot}${round > 0 ? " wrapin" : ""}`}>
              <div className="ob-row-in" style={{ animationDelay: `${80 + i * 100}ms` }}>
                <div className="ob-row">
                  {"brand" in r.av ? (
                    <span className="ob-av ob-av-brand">{r.av.brand}</span>
                  ) : (
                    <img className="ob-av" src={r.av.src} alt="" />
                  )}
                  <div className="ob-row-body">
                    <div className="ob-row-top">
                      <span className="ob-row-name">
                        {r.name}
                        {r.verified && <img src={`${A}/verified.svg`} alt="" width={14} height={14} />}
                      </span>
                      <span className={`ob-row-time${r.verified ? " ob-blue" : ""}`}>{r.time}</span>
                    </div>
                    <div className="ob-row-bottom">
                      {r.seen && <img src={`${A}/seen.svg`} alt="" width={14} height={14} />}
                      <span className={`ob-row-msg${r.seen ? " ob-muted" : ""}`}>{r.msg}</span>
                      {r.count ? <span className="ob-count">{r.count}</span> : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {turns.map((t) => {
        const row = ROWS[mod3(1 - t)];
        const spots = spotsFor(t);
        return row.replies.map((text, j) => {
          const at = SPOTS[spots[j]];
          // They pop one after another once the card has landed in the spotlight.
          const delay = (t === 0 ? 640 : 520) + j * 240;
          return (
            <div
              key={`${t}-${j}`}
              className={`ob-pill-at${t < turn ? " gone" : " now"}`}
              style={{ ...at.style, ["--at" as string]: `${delay}ms` }}
            >
              <div className={`ob-pill ob-pill-${at.side}`}>
                <Me />
                <span className="ob-pill-text">{text}</span>
              </div>
            </div>
          );
        });
      })}
    </div>
  );
}

/* ---------- 2 · Events: four event cards drop in one by one and settle at their tilts ---------- */

type Ev = {
  name: string;
  sub: string;
  art: { src: string; w: number; h: number; crop?: boolean };
  color: string;
  ink: "light" | "dark";
  when: string;
  seats: number;
  line: string;
  cx: number;
  cy: number;
  rot: number;
  /** Figma sets the longer poster title smaller so it stays on two lines. */
  nameSize?: number;
};

const EVENTS: Ev[] = [
  {
    name: "Astro Trivia",
    sub: "Test your space knowledge and explore the universe with the astronomy club",
    art: { src: `${A}/art-planet.svg`, w: 44.69, h: 28.08 },
    color: "var(--ob-purple)",
    ink: "light",
    when: "31st Dec @ 07:00 pm",
    seats: 69,
    line: "Astro Trivia: test your space knowledge ;)",
    cx: 270.9,
    cy: 210.5,
    rot: -10.43,
  },
  {
    name: "Open Mic",
    sub: "Standup, beatboxing and rap",
    art: { src: `${A}/art-vinyl.svg`, w: 48.13, h: 32.79 },
    color: "var(--ob-cream)",
    ink: "dark",
    when: "Today @ 07:00 pm",
    seats: 124,
    line: "Open Mic: standup, beatboxing and rap",
    cx: 100.2,
    cy: 317.8,
    rot: -6.26,
  },
  {
    name: "Ad Teardown",
    sub: "Diving deep into the greatest ads and what makes them work",
    art: { src: `${A}/art-megaphone.svg`, w: 36.01, h: 39.77 },
    color: "var(--ob-blue)",
    ink: "light",
    when: "Saturday @ 07:00 pm",
    seats: 86,
    line: "Ad Teardown: the greatest ads, decoded",
    cx: 126.4,
    cy: 186.1,
    rot: 5.55,
  },
  {
    name: "Build your portfolio site in 45 min",
    sub: "Jump-start your career as a web developer",
    art: { src: `${A}/art-laptop.png`, w: 45.07, h: 34.98, crop: true },
    color: "var(--ob-mint)",
    ink: "dark",
    when: "Tomorrow @ 07:00 pm",
    seats: 212,
    line: "Build your portfolio website in 45 minutes",
    nameSize: 6.45,
    cx: 233,
    cy: 356.3,
    rot: 8.66,
  },
];

export function EventsArt() {
  return (
    <div className="ob-live">
      {EVENTS.map((e, i) => (
        <div key={e.name} className="ob-ev-at" style={{ left: e.cx, top: e.cy, ["--rot" as string]: `${e.rot}deg`, ["--i" as string]: i }}>
          <div className="ob-ev-frame">
            <div className={`ob-ev ob-ev-${e.ink}`} style={{ background: e.color }}>
              <div className="ob-ev-poster">
                <div className="ob-ev-copy">
                  <p className="ob-ev-name" style={e.nameSize ? { fontSize: e.nameSize } : undefined}>
                    {e.name}
                  </p>
                  <p className="ob-ev-sub">{e.sub}</p>
                </div>
                <span className="ob-ev-art" style={{ width: e.art.w, height: e.art.h }}>
                  <img src={e.art.src} alt="" className={e.art.crop ? "ob-crop" : undefined} />
                </span>
              </div>
              <div className="ob-ev-foot">
                <div className="ob-ev-panel">
                  <div className="ob-ev-tags">
                    <span className="ob-ev-tag ob-ev-when">{e.when}</span>
                    <span className="ob-ev-tag">
                      <img src={`${A}/participants.svg`} alt="" width={4.53} height={4.53} />
                      {e.seats}
                    </span>
                  </div>
                  <p className="ob-ev-line">{e.line}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- 4 · Deck: one event card, then the two behind it fan out, hold, fold back, and again ---------- */

type DeckCard = {
  key: string;
  cx: number;
  cy: number;
  rot: number;
  poster: ReactNode;
  posterBg: string;
  footBg: string;
  title: string;
  when: string;
  seats: number;
  cta: "remind" | "join";
  ribbon?: string;
};

/** Centres and tilts from Figma 399:8282; the last card is the front one. */
const DECK: DeckCard[] = [
  {
    key: "astro",
    cx: 218.9,
    cy: 274.45,
    rot: 8.41,
    posterBg: "var(--ob-purple)",
    footBg: "var(--ob-purple)",
    poster: (
      <div className="ob-dp ob-dp-astro">
        <div className="ob-dp-copy">
          <p className="ob-dp-name">Astro Trivia</p>
          <p className="ob-dp-sub">Test your space knowledge and explore the universe with the astronomy club</p>
        </div>
        <img src={`${A}/art-planet.svg`} alt="" width={76.73} height={48.21} />
      </div>
    ),
    title: "Astro Trivia",
    when: "Friday @ 08:00 pm",
    seats: 69,
    cta: "remind",
  },
  {
    key: "pitch",
    cx: 186.9,
    cy: 262.3,
    rot: 0,
    posterBg: "linear-gradient(120.48deg, #3d5aff -21.83%, #516bff 100%)",
    footBg: "#4863ff",
    poster: (
      <div className="ob-dp ob-dp-pitch">
        <span className="ob-dp-qna">QnA</span>
        <img src={`${A}/art-pitch.svg`} alt="" width={60.68} height={57.79} />
        <p className="ob-dp-cap">Let’s clear your doubts before demo day</p>
      </div>
    ),
    title: "Pitch Tank: clear your doubts before demo day",
    when: "Today @ 06:00 pm",
    seats: 142,
    cta: "join",
    ribbon: "Product",
  },
  {
    key: "mic",
    cx: 153.9,
    cy: 266.95,
    rot: -7.21,
    posterBg: "var(--ob-cream)",
    footBg: "var(--ob-cream)",
    poster: (
      <div className="ob-dp ob-dp-mic">
        <div className="ob-dp-copy">
          <p className="ob-dp-name">Open Mic</p>
          <p className="ob-dp-sub">Standup, beatboxing and rap</p>
        </div>
        <span className="ob-dp-vinyl">
          <img src={`${A}/art-vinyl.svg`} alt="" width={82.95} height={56.51} />
        </span>
      </div>
    ),
    title: "Open Mic: standup, beatboxing and rap",
    when: "Today @ 07:00 pm",
    seats: 124,
    cta: "remind",
  },
];

const FRONT = DECK[DECK.length - 1];

export function DeckArt({ on }: { on: boolean }) {
  // Closed for the entrance, then: fan out, hold, fold, hold, and round again.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!on) {
      setOpen(false);
      return;
    }
    let t: ReturnType<typeof setTimeout>;
    const step = (next: boolean, wait: number) => {
      t = setTimeout(() => {
        setOpen(next);
        step(!next, next ? 2200 : 1000);
      }, wait);
    };
    step(true, 860);
    return () => clearTimeout(t);
  }, [on]);

  return (
    <div className="ob-deck3">
      {DECK.map((c, i) => {
        // Closed, every card sits at the front card's place standing straight; open, each tilts out to its own.
        const at = open ? c : { ...FRONT, rot: 0 };
        return (
          <div
            key={c.key}
            className={`ob-dk-at${open ? " open" : ""}`}
            style={{
              transform: `translate(${at.cx}px, ${at.cy}px) rotate(${at.rot}deg)`,
              transitionDelay: open ? `${(DECK.length - 1 - i) * 80}ms` : `${i * 40}ms`,
            }}
          >
            <div className="ob-dk-frame">
              <div className="ob-dk">
                <div className="ob-dk-poster" style={{ background: c.posterBg }}>
                  {c.poster}
                </div>
                <div className="ob-dk-foot" style={{ background: c.footBg }}>
                  <div className="ob-dk-panel">
                    <div className="ob-dk-tags">
                      <span className="ob-dk-tag ob-ev-when">{c.when}</span>
                      <span className="ob-dk-tag">
                        <img src={`${A}/participants.svg`} alt="" width={7.81} height={7.81} />
                        {c.seats}
                      </span>
                    </div>
                    <p className="ob-dk-title">{c.title}</p>
                    <div className="ob-dk-btns">
                      <span className="ob-dk-talk">
                        <img src={`${A}/discussion.svg`} alt="" width={11.71} height={11.71} />
                      </span>
                      {c.cta === "remind" ? (
                        <span className="ob-dk-cta">Remind me</span>
                      ) : (
                        <span className="ob-dk-cta ob-dk-cta-soft">
                          Join event
                          <img src={`${A}/video.svg`} alt="" width={11.71} height={11.71} />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {c.ribbon && <span className="ob-dk-ribbon">{c.ribbon}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- 3 · Challenges: three challenges take turns at the front, each with its own applicant ---------- */

/** Covers styled after the event thumbnails in Dvija's bl-figma file: soft gradient, tag, bold title, a line, art on the right. */
type Cover = {
  bg: string;
  ink: "light" | "dark";
  tag: string;
  title: string;
  line: string;
  art: { src: string; w: number; h: number; crop?: boolean };
};

type Ch = {
  name: string;
  sub: string;
  cover: Cover;
  person: { name: string; line: string; avatar: "me" | string };
};

const CHALLENGES: Ch[] = [
  {
    name: "Redesign a learning app in 48 hours",
    sub: "Top three get a one-on-one mentor review",
    cover: {
      bg: "linear-gradient(120deg, #3d5aff 0%, #6b82ff 100%)",
      ink: "light",
      tag: "Week 12",
      title: "Design Sprint",
      line: "One brief, 48 hours, go",
      art: { src: `${A}/art-laptop.png`, w: 78, h: 60.5, crop: true },
    },
    person: { name: "Aarav Mehta", line: "Product Designer • Building Cohort • Engineering student", avatar: "me" },
  },
  {
    name: "Ship a side project in seven days",
    sub: "Post your progress to the cohort every day",
    cover: {
      bg: "linear-gradient(120deg, #6c24f1 0%, #9a63ff 100%)",
      ink: "light",
      tag: "Week 11",
      title: "Build in Public",
      line: "Ship something in 7 days",
      art: { src: `${A}/art-megaphone.svg`, w: 58, h: 64 },
    },
    person: { name: "Meera Joshi", line: "UX Researcher • Design student • Pune", avatar: `${A}/avatar-toast.png` },
  },
  {
    name: "Get your portfolio torn down live",
    sub: "Feedback from working designers",
    cover: {
      bg: "linear-gradient(120deg, #fee7aa 0%, #fddf8e 100%)",
      ink: "dark",
      tag: "Live",
      title: "Portfolio Roast",
      line: "Honest feedback, no filter",
      art: { src: `${A}/art-pitch.svg`, w: 62, h: 59 },
    },
    person: { name: "Kiran Rao", line: "Visual Designer • Freelance • Mumbai", avatar: `${A}/avatar-toast.png` },
  },
];

/** Each turn the back card comes to the front, the front one tucks to the middle and the middle one goes to the back. */
const PLACES = ["front", "mid", "back"] as const;

function Challenge({ name, sub, cover }: { name: string; sub: string; cover: Cover }) {
  return (
    <div className="ob-pow">
      <div className={`ob-pow-cover ob-pow-${cover.ink}`} style={{ background: cover.bg }}>
        <span className="ob-featured">
          <img src={`${A}/star.svg`} alt="" width={10.61} height={10.61} />
          Featured
        </span>
        <div className="ob-pow-copy">
          <span className="ob-pow-tag">{cover.tag}</span>
          <p className="ob-pow-big">{cover.title}</p>
          <p className="ob-pow-line">{cover.line}</p>
        </div>
        <span className="ob-pow-art" style={{ width: cover.art.w, height: cover.art.h }}>
          <img src={cover.art.src} alt="" className={cover.art.crop ? "ob-crop" : undefined} />
        </span>
      </div>
      <div className="ob-pow-bar">
        <div>
          <p className="ob-pow-name">{name}</p>
          <p className="ob-pow-sub">{sub}</p>
        </div>
        <img src={`${A}/kebab.svg`} alt="" width={3.54} height={15.92} />
      </div>
    </div>
  );
}

export function ChallengesArt({ on }: { on: boolean }) {
  const turn = useTurn(on, 3000);
  const n = CHALLENGES.length;
  const place = (i: number) => PLACES[(i + turn) % n];
  // Alternating class names restart the swap animation on every turn.
  const swap = turn === 0 ? "" : turn % 2 ? " sw-a" : " sw-b";

  return (
    <div className={`ob-ch${turn === 0 ? " intro" : ""}`}>
      <div className="ob-deck">
        {CHALLENGES.map((c, i) => (
          <div key={c.name} className={`ob-deck-card ${place(i)}${swap}`}>
            <Challenge name={c.name} sub={c.sub} cover={c.cover} />
          </div>
        ))}
      </div>
      <div className={`ob-match${swap}`}>
        {CHALLENGES.map((c, i) => (
          <div key={c.name} className={`ob-applicant${place(i) === "front" ? ` on${swap}` : " off"}`}>
            {c.person.avatar === "me" ? <Me /> : <img className="ob-me ob-me-img" src={c.person.avatar} alt="" />}
            <div className="ob-applicant-body">
              <div className="ob-applicant-top">
                <span className="ob-applicant-name">{c.person.name}</span>
                <span className="ob-goodfit">Good fit</span>
              </div>
              <p className="ob-applicant-line">{c.person.line}</p>
            </div>
          </div>
        ))}
        <span className="ob-view">
          View profile
          <img src={`${A}/arrow.svg`} alt="" width={8.22} height={7.12} />
        </span>
      </div>
    </div>
  );
}

export const HEADLINES = [
  "Share ideas and network with 150k members",
  "Learn with live events and workshops",
  "Take on weekly challenges and get noticed",
  "Never miss an open mic or meetup",
];

// Challenges third and the Open Mic deck last (Dvija, 21 Dec).
export const ARTS = [ChatArt, EventsArt, ChallengesArt, DeckArt] as const;
