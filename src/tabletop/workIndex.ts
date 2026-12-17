/**
 * The rows of the Work index, in the order of Dvija's Figma (12 Dec: Index, Binddesk, Boeing, billy&buddy, greenera). Pure: the slugs and
 * `available` flags mirror caseStudy/projects.ts (checked against it, as text, by tests/tabletop/workIndex.test.ts). Nearby was taken off.
 *
 * The index is one spread that works as an accordion (views/WorkSpread.tsx): a row opens (hover previews it, a click keeps it open), fills
 * with `band`, and shows the date, the description and the buttons; the left page shows the project's own left page.
 * Colours are the Figma's: `ink` is the title, pill and description on the open band; `dateInk` the date (a quieter shade of the band);
 * `btn` the "View Case-study" button; `protoInk` the "Prototype" link beside it.
 * `emoji` pops up from behind the row while it is hovered (anacuna.com's illustration; the previous index's, Boeing's added 12 Dec).
 */
export type WorkRow = {
  n: number;
  slug: string;
  title: string;
  available: boolean;
  tag: string;
  band: string;
  ink: string;
  dateInk: string;
  /** The date as the Figma sets it, one line each. */
  date: string[];
  description: string;
  btn: { bg: string; ink: string };
  protoInk: string;
  emoji: string;
  /** Dvija's sticker icon (Figma, 14 Dec), shown in place of the emoji where there is one. */
  icon?: string;
  /** How far the icon turns as it rises (degrees, clockwise). */
  tilt: number;
};

const ICONS = "/assets/work/icons";

/** On a dark band. */
const LIGHT = "#F5F6F5";
/** On a light band (never pure black). */
const DARK = "#1C1C1C";

export const WORK_ROWS: WorkRow[] = [
  {
    n: 1,
    slug: "bind-desk",
    title: "Bind Desk",
    available: true,
    tag: "B2B Insurance SAAS",
    band: "#484848",
    ink: LIGHT,
    dateInk: "#777777",
    date: ["SEP ‘26"],
    description:
      "Commercial insurance processes are fragmented, making document collection and policy verification time-consuming. I designed a unified dashboard to manage documents, flag discrepancies, and streamline broker follow-ups.",
    btn: { bg: LIGHT, ink: DARK },
    protoInk: LIGHT,
    emoji: "🗂️",
    tilt: -12,
    icon: `${ICONS}/bind-desk.svg`, // Figma 185:32822
  },
  {
    n: 2,
    slug: "boeing",
    title: "Boeing",
    available: true,
    tag: "Human-Centered Aviation",
    band: "#0534A3",
    ink: LIGHT,
    dateInk: "#4873D5",
    date: ["JAN ‘25 –", "APR ‘25"],
    description:
      "Aircraft cabins can be difficult to navigate for passengers with different mobility, sensory, and accessibility needs. In collaboration with Boeing and Livewell Collaborative, I explored inclusive wayfinding solutions to make cabin navigation more intuitive.",
    btn: { bg: LIGHT, ink: DARK },
    protoInk: LIGHT,
    emoji: "✈️",
    tilt: 16,
    icon: `${ICONS}/boeing.svg`, // Figma 309:48379 (redrawn plane, 16 Dec)
  },
  {
    n: 3,
    slug: "billy-and-buddy",
    title: "Basket of Choices", // the game's own name (Dvija, 14 Dec); the case study is still Billy & Buddy
    available: true,
    tag: "Financial Education",
    band: "#00B19A",
    ink: DARK,
    dateInk: "#83D8CD",
    date: ["SEP ‘24 –", "DEC ‘24"],
    description:
      "Children age 4-7 often lack opportunities to understand basic money concepts like needs, wants, and budgeting. I designed an interactive shopping game that introduces financial decision-making through playful, age-appropriate scenarios.",
    btn: { bg: DARK, ink: "#F5F6F4" },
    protoInk: "#353534",
    emoji: "🐷",
    tilt: -10,
    icon: `${ICONS}/basket-of-choices.svg`, // Figma 189:32855
  },
  {
    n: 4,
    slug: "solace",
    title: "Solace",
    available: true,
    tag: "Beauty E-Commerce",
    band: "#489C27",
    ink: DARK,
    dateInk: "#8CC874",
    date: ["MAY ‘26 –", "AUG ‘26"],
    description:
      "Skincare claims such as \u201cclean\u201d are often confusing and difficult to verify. I designed an app that scores the formula, explains each ingredient and suggests affordable alternatives to support informed choices.",
    btn: { bg: DARK, ink: "#F5F6F4" },
    protoInk: "#353534",
    emoji: "🌱",
    icon: `${ICONS}/solace.svg`,
    tilt: 10,
  },
  // Coming soon: listed, not clickable (no case study yet). Each has its own band, in the same colour pattern as the others.
  {
    n: 5,
    slug: "trialops",
    title: "OnCore",
    available: false,
    tag: "Clinical Trial Navigator",
    band: "#6B4FBB",
    ink: LIGHT,
    dateInk: "#A897E0",
    date: ["2026"],
    description: "Coordinating clinical trial sites and their paperwork across many tools, in one calm workspace. Case study coming soon.",
    btn: { bg: LIGHT, ink: DARK },
    protoInk: LIGHT,
    emoji: "🧪",
    tilt: 14,
    icon: `${ICONS}/oncore.svg`, // Figma 277:46347, the microscope (16 Dec)
  },
  {
    n: 6,
    slug: "nearby",
    title: "Nearby",
    available: false,
    tag: "Local Discovery",
    band: "#E8A0B4",
    ink: DARK,
    dateInk: "#B5606F",
    date: ["2026"],
    description: "Finding the right local place quickly, with recommendations that feel personal rather than paid. Case study coming soon.",
    btn: { bg: DARK, ink: "#F5F6F4" },
    protoInk: "#353534",
    emoji: "📍",
    tilt: -16,
  },
];

export function rowBySlug(slug: string): WorkRow | undefined {
  return WORK_ROWS.find((r) => r.slug === slug);
}
