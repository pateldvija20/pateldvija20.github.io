/**
 * The case studies, in display order: published work first, then the ones still coming, so a visitor meets real case studies before
 * placeholders. `src/tabletop/workIndex.ts` mirrors the `wip` flags (a test checks it against this file).
 *
 * `thumb` files are committed under `public/assets/projects/`, downloaded from the Figma fills rather than linked: the MCP asset URLs
 * expire after ~7 days.
 */
import type { ComponentType } from "react";
import { HeroVideo } from "./HeroVideo";
import { heroLoop } from "./caseStudyKit";
import { externalCaseOf } from "./externalCases";

export type Project = {
  /** Stable id, also the thumbnail's filename stem. */
  slug: string;
  /** Shown in the tab pill on the sheet. */
  name: string;
  thumb: string;
  /** Case study not published yet: clicking says "coming soon" instead of
   *  opening, and the card shows the shared Coming Soon art. */
  wip?: boolean;
  /** Case-study copy. Only the header is authored so far — the body sections
   *  arrive per project, so everything below is optional. */
  type?: string;
  year?: string;
  title?: string;
  /** Full-width art shown above the header (Figma `Project Main Image`). */
  hero?: string;
  /**
   * The hero's own height/width, when the art is not the template's default
   * 16:9. Solace's `Project Main Image` is 1212x600, so cropping it to 16:9
   * would scale it up and clip the outer two phones off the lineup.
   */
  heroAspect?: number;
  /**
   * A silent loop shown wherever `hero` is (Work tile, related cards, the case
   * study's own hero), as a path stem with `.webm` and `.mp4` beside it. Its
   * first frame is `hero`, so the still stays the poster, the folder sheet and
   * the morph image.
   */
  heroVideo?: string;
  /**
   * An animated hero drawn in code, shown in place of `hero`/`heroVideo` on the
   * Work tile and the case study's own hero. It fills its box and draws its own
   * backdrop gap, so `heroClip` and `heroMax`'s art box do not apply to it.
   */
  heroLoop?: ComponentType<{ className?: string }>;
  /**
   * The case study is written up on another site: the spread's button opens this URL in a new tab, and nothing here routes to
   * /work/<slug>/read. Set from externalCases.ts (pure, so the desk's reducer can read it too).
   */
  externalUrl?: string;
  /** The button's words when `externalUrl` is set (the arrow is added). */
  externalLabel?: string;
  /**
   * The short description on the spread's right page, for a project with no case study (so no TL;DR to take it from).
   * Others take theirs from the first paragraph of their case's "tldr" section.
   */
  lede?: string;
  /**
   * A flat colour behind the hero art, the same in light and dark.
   */
  heroBg?: string;
  /** A line under the case study's footer, after the rights line. */
  footnote?: string;
  /**
   * A `clip-path` that trims the hero art to the part worth showing, so the
   * colour behind it (`heroBg`) replaces the art's own backdrop without the art
   * itself being tinted.
   */
  heroClip?: string;
  /**
   * `compact` swaps CaseStudy's own chrome (section labels, meta row, section
   * gap, an 800px reading column) for the tighter scale taken from
   * madhurima.me/work/loan-servicing. Other projects keep the Figma rhythm.
   */
  scale?: "compact";
  /** Cap the case study's hero at this share of the viewport height, so the page
   *  body always starts visibly below it. */
  heroMax?: number;
};

export const PROJECTS: Project[] = [
  {
    slug: "bind-desk",
    name: "Bind Desk",
    thumb: "/assets/projects/bind-desk/peek.jpg",
    type: "B2B Insurance SaaS",
    year: "2026",
    title: "Redesigning Bind Desk for faster, safer binding",
    footnote: "Company, people and data in this case study are fictional.",
    // A sneak peek, shaped like the Work tile (1800x1170 at source): the
    // product window on a tinted backdrop, cropped off the bottom edge.
    hero: "/assets/projects/bind-desk/peek.jpg",
    heroVideo: "/assets/projects/bind-desk/peek",
    heroAspect: 936 / 1440,
    heroBg: "#FFF3DA",
    heroLoop: HeroVideo,
    scale: "compact",
    heroMax: 0.6,
    // The product window inside the 1440x936 clip, with its corner radius.
    heroClip: "inset(9.3% 7.78% 9.4% 7.78% round 1% / 1.6%)",
  },
  {
    slug: "billy-and-buddy",
    name: "Basket of Choices", // the game's own name, as on the Work index (Dvija, 14 Dec)
    thumb: "/assets/projects/billy-and-buddy/game-hero.jpg",
    type: "Making Financial Education",
    year: "2024",
    title: "Basket of Choices, a shopping game for kids",
    footnote: "Billy & Buddy is a proposed service; the game is a working prototype, not yet tested with children.",
    hero: "/assets/projects/billy-and-buddy/hero/loop.jpg",
    heroVideo: "/assets/projects/billy-and-buddy/hero/loop",
    // The game window on the game's own teal wash, as Bind Desk's hero does.
    heroAspect: 936 / 1440,
    heroBg: "#CEF0EF",
    heroLoop: heroLoop("/assets/projects/billy-and-buddy/hero/loop", 1200 / 779, { tab: "Basket of Choices", url: "billyandbuddy.example/play" }),
    scale: "compact",
    heroMax: 0.6,
  },
  {
    slug: "solace",
    name: "Solace",
    thumb: "/assets/projects/greenera.jpg",
    type: "E-Commerce · Beauty",
    year: "2025",
    title: "Designing Solace for informed skincare shopping",
    // A loop recorded from the prototype: the camera, a scan, the score card rising and expanding.
    hero: "/assets/projects/greenera/hero/loop.jpg",
    heroVideo: "/assets/projects/greenera/hero/loop",
    heroAspect: 936 / 1440,
    heroBg: "#E6F7E1",
    scale: "compact",
    heroMax: 0.6,
  },
  {
    slug: "boeing",
    name: "Boeing",
    // The blueprint collage from Dvija's Figma (the spread's top picture), converted to .webp.
    thumb: "/assets/projects/boeing/top.webp",
    hero: "/assets/projects/boeing/top.webp",
    heroAspect: 0.75,
    heroBg: "#002F9E",
    type: "Beyond the Aisle",
    title: "Rethinking inclusive way-finding in the aircraft cabin.",
    lede: "In collaboration with Boeing and Livewell Collaborative, we explored intuitive, human-centered solutions to make aircraft navigation more accessible, and inclusive for passengers of all abilities.",
    externalUrl: externalCaseOf("boeing")?.url,
    externalLabel: externalCaseOf("boeing")?.label,
  },
  {
    slug: "burnout",
    name: "Burnout",
    thumb: "/assets/projects/coming-soon.png",
    wip: true,
  },
  {
    slug: "nearby",
    name: "Nearby",
    thumb: "/assets/projects/coming-soon.png",
    wip: true,
  },
  {
    slug: "trialops",
    name: "TrialOps",
    thumb: "/assets/projects/coming-soon.png",
    wip: true,
  },
  {
    slug: "flow",
    name: "Flow",
    thumb: "/assets/projects/coming-soon.png",
    wip: true,
  },
  {
    slug: "shopping-agent",
    name: "Shopping AI Agent",
    thumb: "/assets/projects/coming-soon.png",
    wip: true,
  },
];

/**
 * The image a project shows on its folder sheet and on the card that pulls
 * out of it. This is deliberately the case study's own hero when there is one:
 * the expanded page collapses back into that card, so if the two carried
 * different pictures the shrink ended on a cut. Projects without a hero yet
 * fall back to their standalone thumbnail.
 */
export const cardImage = (p: Project) => p.hero ?? p.thumb;
