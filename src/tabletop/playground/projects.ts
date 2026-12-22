import type { ComponentType } from "react";
import type { LabModule } from "./lab/types.ts";

/**
 * The Playground's 19 items (Dvija's list, 14 Dec): HackSVIT 2022 and Job Desk are done; the rest are placeholders until their
 * content arrives. A project's gallery is a column of cards: one image across, two side by side, or the 3D bottle.
 */
export type PlayCard =
  | { kind: "image"; src: string; alt: string; ratio: number }
  | { kind: "pair"; items: { src: string; alt: string; ratio: number }[] }
  /** The 3D bottle; with `beside`, it shares its row with that image (two up, as a pair), its stage taking the image's shape. */
  | { kind: "bottle"; beside?: { src: string; alt: string; ratio: number; zoom?: number; origin?: string } }
  /** A silent screen recording: plays muted on loop while on screen; `poster` is its first look and the page-turn copy's picture. */
  | { kind: "video"; src: string; /** A WebM of the same clip, offered first. */ webm?: string; poster: string; label: string; ratio: number }
  /** An editable component: loaded when its sheet opens, drawn by <Lab> with its controls and copy buttons. */
  | { kind: "lab"; load: () => Promise<{ default: LabModule }> }
  /** A live piece (a tool, or a component to play with), loaded when its sheet opens. */
  | {
      kind: "tool";
      load: () => Promise<{ default: ComponentType }>;
      label: string;
      /** The card's colour, matched to the component's own background. */
      bg?: string;
      /** Half width: runs of half cards sit two to a row. */
      half?: boolean;
      /** Two rows tall on the left of a two-column block, the next two half cards stacked beside it (the Icons' phone, Dvija 21 Dec). */
      tall?: boolean;
      /** A small looping clip of the piece in use, shown at the card's top right above the live component. */
      pip?: { src: string; webm?: string; poster: string; label: string };
    }
  /** A column of stills, each optionally with a short demo video. */
  | { kind: "stills"; items: { src: string; alt: string; ratio: number; video?: { mp4: string; webm: string } }[]; caption?: string }
  | { kind: "placeholder" };

// Three categories (Dvija, 15 Dec): Projects (what was Identity and Product), Tool, and Exploration (what was Component and
// Exploration). No tooltip lines: the name says it.
export type PlayTag = "Projects" | "Tool" | "Exploration";

/** Each category's colour: the stickers on the spread and the pill on a project's sheet (Dvija, 15 Dec). */
export const TAG_COLORS: Record<PlayTag, { bg: string; ink: string }> = {
  Projects: { bg: "#3d8bff", ink: "#f4f8ff" },
  Tool: { bg: "#ffd23f", ink: "#2b2205" },
  Exploration: { bg: "#ff5fa2", ink: "#2b0716" },
};

/**
 * The chips over the Playground's grid (Dvija, 16 Dec; Figma 291:47997): All, then these. A project can sit under more than one.
 * Tools (the toggle's other side) shows the Tool-tagged projects with no chips.
 */
export type PlayChip = "Interaction" | "Motion" | "3D" | "Brand" | "Illustration" | "App concepts";
/** By craft, as recruiters scan for a skill (Dvija, 21 Dec; was UI, Brand, 3D, Icon, Motion, Visual): Interaction is a piece to play with,
 *  App concepts a whole product's screens. Two at most per project, the first is its grey label. */
export const PLAY_CHIPS: PlayChip[] = ["Interaction", "Motion", "3D", "Brand", "Illustration", "App concepts"];

/** Which side of the grid's toggle a project is on: Tools for the Tool tag, Exploration for everything else (Dvija, 16 Dec). */
/** The grey label beside a title on the grid: its chips (Dvija, 21 Dec: HackSVIT Brand, the footer Interaction, the card 3D and Interaction), else its tag. */
export const playCat = (p: { chips: PlayChip[]; tag: PlayTag }): string => (p.chips.length ? p.chips.join(", ") : p.tag);

export const playSide = (p: { tag: PlayTag }): "Exploration" | "Tools" => (p.tag === "Tool" ? "Tools" : "Exploration");

export type PlayProject = {
  slug: string;
  title: string;
  /** The grid's chips this project shows under (none for a tool). */
  chips: PlayChip[];
  date: string;
  tag: PlayTag;
  body: string;
  cards: PlayCard[];
  /** The project's picture on the Playground spread, cropped to fill (`pos` as CSS object-position). None: a "coming soon" panel. */
  cover?: { src: string; pos?: string; /** "contain": the picture is shown whole on its own margin colour, never cropped. */ fit?: "contain"; };
  /** A composed thumbnail for the current slide in place of `cover`, by name (the view maps it to its component, so this file stays loadable by the tests). */
  thumb?: "hacksvit" | "stamp" | "icons" | "onboarding";
  placeholder?: boolean;
  /** The pill on the project's page in place of its categories (the Folder: "UI component"; Dvija, 19 Dec). Without it the pill shows playCat, as the grid does. */
  label?: string;
  /** Copy rows on the sheet's panel: each string is loaded on its first click. */
  copy?: { code?: () => Promise<string>; prompt?: () => Promise<string> };
};

const HS = "/assets/playground/hacksvit";

const HACKSVIT: PlayProject = {
  slug: "hacksvit-2022",
  title: "HackSVIT 2022",
  tag: "Projects",
  chips: ["Brand"],
  date: "Sep ‘21—Apr ‘22",
  cover: { src: `${HS}/hero.png` },
  thumb: "hacksvit",
  body: "HACKSVIT 2022 marked the return of in-person hackathons after two years of virtual events. The challenge was to make the event feel more like a welcoming community than a technical competition. I led the visual identity from scratch, creating five mascot characters representing different problem-solving mindsets and extending the identity across event branding, promotional collateral, and a mobile-first website. The result was a cohesive, approachable experience that made the event more memorable and simplified registration and Discord onboarding for participants.",
  cards: [
    // The poster wall first, then the bottle, then the posters (Dvija, 13 Dec).
    { kind: "image", src: `${HS}/wall.jpg`, alt: "Three HackSVIT posters on a slatted wall: a seminar, the main event and a workshop", ratio: 1548 / 819 },
    // The tote beside the bottle, in one row (Dvija, 13 Dec).
    {
      kind: "bottle",
      beside: { src: `${HS}/tote.jpg`, alt: "A black HackSVIT tote bag hanging on a peg: Hack the Future, with the mascots among line-drawn shapes", ratio: 1088 / 1400, zoom: 1.4, origin: "50% 55%" },
    },
    {
      kind: "pair",
      items: [
        { src: `${HS}/poster-white.png`, alt: "HackSVIT poster: Hack the Future, Code the Change, with the mascots", ratio: 600 / 798 },
        { src: `${HS}/poster-blue.png`, alt: "HackSVIT poster on blue: a grid of cards with the mascots and the logo", ratio: 600 / 797 },
      ],
    },
  ],
};

const JD = "/assets/playground/job-desk";

/** Moves to a later spread; kept here for reuse. */
export const JOB_DESK: PlayProject = {
  slug: "job-desk",
  title: "Job Desk",
  tag: "Projects",
  chips: ["App concepts"],
  date: "Nov ‘26—Dec ‘26",
  cover: { src: `${JD}/poster.jpg` },
  body: "Job Desk automates the job hunt end to end. It searches postings across portals like Workday, Greenhouse, LinkedIn and Handshake with AND/OR filters for level, role, location, salary and date, applies with tailored materials, and drafts outreach for email, LinkedIn and Handshake. An Auto mode runs the search and applications on a set count; a Manual mode leaves the search to me, with a log of every application.",
  cards: [{ kind: "video", src: `${JD}/walkthrough.mp4`, poster: `${JD}/poster.jpg`, label: "A walkthrough of Job Desk, the AI job search desk", ratio: 1920 / 1080 }],
};

const FT = "/assets/playground/footer";

const FOOTER: PlayProject = {
  slug: "footer",
  title: "The Desk Footer",
  tag: "Exploration",
  chips: ["Interaction"],
  date: "Dec ‘26",
  cover: { src: `${FT}/loop.mp4`, fit: "contain" },
  body: "A footer seen from above the desk: a live clock, a swivelling chair and a notepad that folds out to send a note.",
  cards: [
    {
      kind: "tool",
      load: () => import("./items/footer/Component.tsx"),
      label: "The contact footer, live: hover the links, brush the chair, click a paper ball to write a note",
      pip: {
        src: `${FT}/loop.mp4`,
        webm: `${FT}/loop.webm`,
        poster: `${FT}/poster.jpg`,
        label: "The contact footer in use: hovering links, the clock ticking, the chair swivelling and a note sent into the bin",
      },
    },
  ],

  copy: {
    code: () => import("./items/footer/code.ts").then((m) => m.footerCode()),
    prompt: () => import("./items/footer/prompt.ts").then((m) => m.FOOTER_PROMPT),
  },
};

const METAL_CARD: PlayProject = {
  slug: "metal-card",
  title: "My Ramp Card",
  tag: "Exploration",
  chips: ["3D", "Interaction"],
  date: "Dec ‘26",
  // A loop of the card tilting and rippling, recorded from the live piece (Dvija, 19 Dec).
  cover: { src: "/assets/playground/metal-card/loop.mp4" },
  body: "Everyone at Ramp has their own take on the Ramp card, so I made one too: a metal mesh card that tilts toward your cursor. Click it for a ripple.",
  cards: [
    {
      kind: "tool",
      load: () => import("./items/metal-card/Mesh.tsx"),
      label: "The metal card, live: move the cursor to tilt it, click to send a ripple",
    },
  ],
};

const soon = (slug: string, title: string, tag: PlayTag, chips: PlayChip[]): PlayProject => ({
  slug,
  title,
  tag,
  chips,
  date: "Coming soon",
  body: "This piece is on its way.",
  cards: [{ kind: "placeholder" }],
  placeholder: true,
});

const FOLDER: PlayProject = {
  slug: "folder",
  title: "Interactive Folder",
  tag: "Exploration",
  label: "UI component",
  chips: ["Interaction"],
  date: "Dec ‘26",
  // A loop of the folder opening on hover, a sheet pulled out to full size and put back, recorded from the live piece (Dvija, 19 Dec).
  cover: { src: "/assets/playground/folder/loop.mp4" },
  body: "The file folder from the first version of my desk, back as a piece of its own. Hover to open it, then pull a sheet out.",
  cards: [
    {
      kind: "tool",
      load: () => import("./items/folder/Folder.tsx"),
      label: "The folder, live: hover to open it, click a sheet to pull it out",
    },
  ],
  copy: {
    code: () => import("./items/folder/Folder.tsx?raw").then((m) => m.default as string),
    prompt: () => import("./items/folder/prompt.ts").then((m) => m.FOLDER_PROMPT),
  },
};

const stickerCard = (pick: (m: typeof import("./items/stickers/Stickers.tsx")) => ComponentType, label: string, half = true): PlayCard => ({
  kind: "tool",
  load: () => import("./items/stickers/Stickers.tsx").then((m) => ({ default: pick(m) })),
  label,
  half,
});

const STICKERS: PlayProject = {
  slug: "stickers",
  title: "Sticker Pack Design",
  tag: "Exploration",
  label: "Sticker exploration",
  chips: ["Illustration", "Motion"],
  date: "Dec ‘26",
  body: "Six stickers in three styles, for a light and a dark page. Each one acts out its idea. On its own card, drag the two lines to compare the styles; on the mat, pick a sticker up to peel it off and move it.",
  cards: [
    // The show reel first, then the singles two to a row, then the mat (Dvija, 19 Dec).
    { kind: "video", src: "/assets/playground/stickers/loop.mp4", poster: "/assets/playground/stickers/poster.jpg", label: "The show reel: the stickers swapping and acting, one in all three styles, a corner peel, then all eighteen in a grid scattering onto the mat", ratio: 900 / 800 },
    stickerCard((m) => m.BalanceCard, "The balance sticker: drag the lines to compare its three styles"),
    stickerCard((m) => m.MagnifierCard, "The magnifier sticker: drag the lines to compare its three styles"),
    stickerCard((m) => m.PuzzleCard, "The puzzle sticker: drag the lines to compare its three styles"),
    stickerCard((m) => m.SignpostCard, "The signpost sticker: drag the lines to compare its three styles"),
    stickerCard((m) => m.PapersCard, "The papers sticker: drag the lines to compare its three styles"),
    stickerCard((m) => m.CursorCard, "The cursor sticker: drag the lines to compare its three styles"),
    stickerCard((m) => m.Mat, "All eighteen stickers on the cutting mat: pick one up to peel it off and move it", false),
  ],
  cover: { src: "/assets/playground/stickers/loop.mp4" },
};

const iconCard = (pick: (m: typeof import("./items/icons/Icons.tsx")) => ComponentType, label: string): PlayCard => ({
  kind: "tool",
  load: () => import("./items/icons/Icons.tsx").then((m) => ({ default: pick(m) })),
  label,
  half: true,
});

/** A use-case scene for the Icons page: the icons at work in made-up product UI, looping on its own. */
const sceneCard = (pick: (m: typeof import("./items/icons/Scenes.tsx")) => ComponentType, label: string, half = false, tall = false): PlayCard => ({
  kind: "tool",
  load: () => import("./items/icons/Scenes.tsx").then((m) => ({ default: pick(m) })),
  label,
  half,
  tall,
});

/**
 * The Icons (Dvija, 21 Dec; Figma 403:8755): all ten on their tiles across the top, then a card per icon two to a row, with four
 * use-case scenes mixed in among them (no show reel: the scenes show the icons in use instead).
 */
const ICONS_PROJECT: PlayProject = {
  slug: "icons",
  title: "Animated Icon Design",
  tag: "Exploration",
  label: "Icon exploration",
  chips: ["Illustration", "Motion"],
  date: "Dec ‘26",
  thumb: "icons",
  body: "Ten topic icons in one family: soft 2.5D shapes, black bodies and bright accents, each on a pale tile of its own colour. Every icon acts out its topic on a gentle loop; watch them at work too in a social post, a dashboard, community cards and a phone screen.",
  cards: [
    {
      kind: "tool",
      load: () => import("./items/icons/Icons.tsx").then((m) => ({ default: m.ReelCard })),
      label: "All ten icons on their tiles, each acting out its topic in turn",
    },
    iconCard((m) => m.DesignCard, "The design icon, on loop: the brush paints a Z"),
    sceneCard((m) => m.SocialScene, "In use: a social post announcing a design sprint, with the icons as its avatar, tag and reactions", true),
    iconCard((m) => m.MemeCard, "The meme icon, on loop: it laughs"),
    iconCard((m) => m.MarketingCard, "The marketing icon, on loop: the reactions stream out"),
    sceneCard((m) => m.DashboardScene, "In use: a desktop dashboard with the icons as its navigation, stat badges and chart legend"),
    iconCard((m) => m.FinanceCard, "The finance icon, on loop: the coins flip"),
    iconCard((m) => m.WalletCard, "The wallet icon, on loop: it squeezes and springs open"),
    sceneCard((m) => m.PhoneScene, "In use: a phone topic picker, choosing interests by their icons", true, true),
    iconCard((m) => m.StartupCard, "The startup icon, on loop: the flame flares"),
    iconCard((m) => m.Web3Card, "The web3 icon, on loop: the block turns and slots in"),
    iconCard((m) => m.ChatCard, "The community icon, on loop: the bubbles talk"),
    iconCard((m) => m.CodingCard, "The coding icon, on loop: it types"),
    sceneCard((m) => m.CardsScene, "In use: community cards, a cursor clicking Join on each as its art plays"),
    iconCard((m) => m.VideoCard, "The video editing icon, on loop: the pen presses play"),
  ],
};

const onboardingCard = (pick: (m: typeof import("./items/onboarding/cards.tsx")) => ComponentType, label: string, half = true): PlayCard => ({
  kind: "tool",
  load: () => import("./items/onboarding/cards.tsx").then((m) => ({ default: pick(m) })),
  label,
  half,
});

const OB = "/assets/playground/onboarding";

/** The onboarding (Dvija, 20–21 Dec; Figma 195:39239): the welcome screens rebuilt as a working onboarding for a made-up learning app. */
const ONBOARDING: PlayProject = {
  slug: "onboarding",
  title: "Onboarding Design",
  tag: "Exploration",
  label: "Onboarding animation",
  chips: ["Motion", "App concepts"],
  date: "Dec ‘26",
  // One lap of the full flow, recorded from the live piece (tools/onboarding-review/record.mjs).
  // The grid card shows the pictures live (Dvija, 21 Dec: the zoomed clip looked blurred).
  thumb: "onboarding",
  cover: { src: `${OB}/loop.mp4` },
  // A draft line until Dvija's paragraph arrives.
  body: "Four welcome screens for Cohort, a made-up learning community, rebuilt as a working onboarding. Each screen acts out what the app does: chats rolling through a spotlight, live events dropping in, weekly challenges shuffling to the front and a deck of open mics fanning out. The flow plays on its own; swipe, drag or click a dot to move through it.",
  cards: [
    onboardingCard((m) => m.FlowCard, "The onboarding, live: swipe, drag or click a dot to move through the four screens", false),
    onboardingCard((m) => m.ChatCard, "Screen 1: chats roll through the spotlight and replies pop up"),
    onboardingCard((m) => m.EventsCard, "Screen 2: live event cards drop in and settle"),
    onboardingCard((m) => m.ChallengesCard, "Screen 3: three challenges take turns at the front, each with its applicant"),
    onboardingCard((m) => m.DeckCard, "Screen 4: the open mic card fans out into a deck"),
  ],
};

const STAMP: PlayProject = {
  slug: "stamp",
  title: "Interactive Stamp Tool",
  tag: "Tool",
  chips: [],
  date: "Dec ‘26",
  // The card filled with prints, every stamp in a mix of inks (Dvija, 19 Dec), drawn live with the tool's own ink.
  thumb: "stamp",
  body: "Four small rubber stamps in a steel holder, and an inkpad. Pick one up, hold it on the inkpad to soak up ink (longer for more), then click anywhere on the card to stamp; hold the press longer for a fuller, darker print. It starts dry and runs dry again as you go. Hover the circle on the pad to change its colour, add your own picture as a stamp, and put the stamp back in its holder (or press Esc) when you’re done.",
  cards: [
    {
      kind: "tool",
      load: () => import("./items/stamp/Stamp.tsx"),
      label: "The stamp tool, live: pick a stamp from the holder, hold it on the inkpad, click the card to stamp, hold for a darker print",
    },
  ],
};

export const PLAY_PROJECTS: PlayProject[] = [
  HACKSVIT,
  FOOTER,
  METAL_CARD,
  // Chips from Dvija's list (16 Dec); the Puzzle tool was dropped.
  FOLDER,
  STICKERS,
  STAMP,
  ICONS_PROJECT,
  ONBOARDING,
  soon("nouri", "Nouri + meal planner", "Projects", ["App concepts"]),
  soon("aletheia", "Aletheia", "Projects", ["App concepts"]),
  soon("knora", "Knora", "Projects", ["App concepts"]),
  // Moved from the Work index (Dvija, 16 Dec).
  soon("errands", "Errands", "Projects", ["App concepts"]),
  soon("flow", "Flow", "Projects", ["App concepts"]),
];

/** The stickers on HackSVIT's bottle, spread evenly round it. */
export const BOTTLE_STICKERS = [
  { url: `${HS}/stickers/feedback.png`, w: 242, h: 210 },
  { url: `${HS}/stickers/coins.png`, w: 257, h: 130 },
  { url: `${HS}/stickers/great-idea.png`, w: 178, h: 217 },
  { url: `${HS}/stickers/turtle.png`, w: 288, h: 194 },
  { url: `${HS}/stickers/lol.png`, w: 169, h: 136 },
];
export const BOTTLE_URL = `${HS}/bottle.glb`;
/** A still of the bottle (transparent, the stage's 1548 × 809), for the page textures a turn carries, where the 3D canvas is not drawn. */
export const BOTTLE_STILL = `${HS}/bottle-still.png`;

