import { PROTOTYPE as BIND_DESK_PROTOTYPE } from "../../caseStudy/bindDeskLinks.ts";
import { externalCaseOf } from "../../caseStudy/externalCases.ts";

/**
 * The four project spreads from Dvija's Figma (10 Dec), in one place. Each spread is two pages of 1238.5 x 1601.16 frame px (the same
 * aspect as the 864 x 1117 pages the Boeing design used). The HTML (SpreadView, RightPage) and the page-turn canvases (spreadArt.ts) both read
 * these numbers, so they cannot drift apart. The right page is one shared layout; only the words and the button colours differ.
 */

export const FW = 1238.5;
export const FH = 1601.16;

/** The projects that have one of these spreads, in index order. */
export const SPREAD_SLUGS = ["bind-desk", "billy-and-buddy", "solace", "boeing"] as const;
export type SpreadSlug = (typeof SPREAD_SLUGS)[number];
export const hasSpread = (slug: string): slug is SpreadSlug => (SPREAD_SLUGS as readonly string[]).includes(slug);

/** The site's ink: never pure black. */
export const INK = "#0B0806";
export const LIGHT_TEXT = "#FAFBFC";
export const DARK_TEXT = "#1C1D1E";

/** The right page's layout, in frame px. The content box is as wide as the page with 140 of padding, a column centred on the page's height. */
export const RIGHT = {
  pad: 140,
  gap: 64,
  /** Between the description and the buttons. */
  descGap: 45.87,
  row: { size: 32, lineH: 48, eyebrowWeight: 700, dateWeight: 500 },
  title: { size: 72, lineH: 86.4, weight: 700 },
  desc: { size: 32, lineH: 44.8, weight: 500 },
  btn: { size: 32, lineH: 48, weight: 600, padX: 32, padY: 16, gap: 14.334, arrowW: 18.6347, arrowH: 21.1119, rowGap: 46 },
} as const;

/** The button arrow (Figma's vector), in an 18.6347 x 21.1119 box; filled with the button's own text colour. */
export const ARROW_PATH =
  "M7.06506 0.419635C7.62471 -0.14002 8.53221 -0.139736 9.09204 0.419635L18.2149 9.54247C18.7747 10.1023 18.7747 11.0097 18.2149 11.5695L9.09204 20.6923C8.53221 21.2517 7.62471 21.252 7.06506 20.6923C6.5054 20.1326 6.50569 19.2251 7.06506 18.6653L13.741 11.9894H0V9.12252H13.741L7.06506 2.44662C6.50569 1.88679 6.5054 0.97929 7.06506 0.419635Z";

export type SpreadButton = { bg: string; ink: string };

export type SpreadContent = {
  slug: SpreadSlug;
  eyebrow: string;
  date: string;
  /** The title as paragraphs: each is wrapped to the column on its own, so Figma's forced break (Boeing, after "inclusive") is kept. */
  title: string[];
  description: string;
  primary: SpreadButton;
  secondary: SpreadButton;
  /** The prototype's address, opened in a new tab; "" hides the button (no prototype exists). */
  prototype: string;
};

export const PRIMARY_LABEL = "View Case-study";
export const SECONDARY_LABEL = "Prototype";

export const CONTENT: Record<SpreadSlug, SpreadContent> = {
  boeing: {
    slug: "boeing",
    eyebrow: "Beyond the Aisle",
    date: "Jan ‘25 – Apr ‘25",
    title: ["Rethinking inclusive", "way-finding in the aircraft cabin"],
    description:
      "In collaboration with Boeing and Livewell Collaborative, we explored intuitive, human-centered solutions to make aircraft navigation more accessible, and inclusive for passengers of all abilities.",
    primary: { bg: "#0E3DAC", ink: LIGHT_TEXT },
    secondary: { bg: "#ECECEC", ink: DARK_TEXT },
    // No prototype exists for Boeing anywhere in the repo, so its button is hidden.
    prototype: "",
  },
  solace: {
    slug: "solace",
    eyebrow: "Solace",
    date: "May ‘26 – Aug ‘26",
    title: ["Making skincare claims easier to understand and trust"],
    description:
      "Solace is a skincare shopping app that turns confusing \u201cclean\u201d and safety claims into clear product scores, ingredient insights and affordable alternatives, so shoppers can choose with confidence.",
    primary: { bg: "#256109", ink: LIGHT_TEXT },
    secondary: { bg: "#ECECEC", ink: DARK_TEXT },
    // A static build of the v3 screens in public/greenera/ (caseStudy/greenera.tsx links the same page).
    prototype: "/greenera/index.html",
  },
  "billy-and-buddy": {
    slug: "billy-and-buddy",
    eyebrow: "Basket of Choices",
    date: "Sep ‘24 – Dec ‘24",
    title: ["Designing Early Financial Education Through Interactive Play"],
    description:
      "Designed a playful financial literacy game that helps children aged 4–7 understand needs, wants, and budgeting through interactive shopping scenarios.",
    primary: { bg: "#FFD567", ink: DARK_TEXT },
    secondary: { bg: "#ECECEC", ink: DARK_TEXT },
    // The playable game in public/billy-and-buddy-game/ (caseStudy/billyAndBuddy.tsx links the same page).
    prototype: "/billy-and-buddy-game/",
  },
  "bind-desk": {
    slug: "bind-desk",
    eyebrow: "Bind Desk",
    date: "Sep ‘25",
    title: ["Simplifying Document Collection and Verification for Commercial Insurance"],
    // Copied exactly as written in the Figma, typo included ("to brings").
    description: "Dashboard Design to brings document collection, discrepancy detection, broker follow-ups, and policy verification into one workflow.",
    primary: { bg: "#424242", ink: LIGHT_TEXT },
    secondary: { bg: "#ECECEC", ink: DARK_TEXT },
    prototype: BIND_DESK_PROTOTYPE,
  },
};

/** Where "View Case-study" goes: an address on another site (Boeing, new tab) or "" for the case reader here. */
export const caseUrl = (slug: SpreadSlug) => externalCaseOf(slug)?.url ?? "";

/** Bind Desk's left page. */
export const BIND_DESK_PAGE = {
  bg: "#3A3A3A",
  card: { w: 997.68, h: 623.55, r: 17.2, centreOffset: -312.49 },
  box: { x: 0, y: 884.05, w: 1238.5, h: 1163.29 },
  poster: "/assets/projects/bind-desk/card.webp",
  video: "/assets/projects/bind-desk/hero/loop",
  boxSrc: "/assets/projects/bind-desk/box.svg",
} as const;

/** The three SVG left pages, as files for the page-turn canvases. */
export const LEFT_SRC = {
  solace: "/assets/projects/greenera/left-white.svg",
  "billy-and-buddy": "/assets/projects/billy-and-buddy/left.svg",
} as const;
