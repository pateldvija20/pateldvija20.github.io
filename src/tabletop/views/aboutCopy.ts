/**
 * DRAFT copy written by Claude from existing facts; Dvija to review.
 *
 * Every fact comes from the first desk site's About and CV copy. The intro and "Off the clock" are
 * the two existing ABOUT paragraphs, word for word. Edit freely: the layout reads this file and nothing else.
 */
export const ABOUT_HEADING = "Hi, I’m Dvija Patel.";

export type AboutBlock = { heading: string; body: string[] };

export const ABOUT_INTRO =
  "I believe in creating meaningful products through the intersection of technology, culture, and human behavior. I explore ideas from research to interactive experiences, always seeking new perspectives that shape the way I see and create.";

export const HOW_I_WORK: AboutBlock = {
  heading: "How I work",
  body: [
    "I am a product designer with four years of experience. Most of it is 0→1 work at startups.",
    "I want what I make to feel human and easy to use.",
  ],
};

export const WHERE_IVE_BEEN: AboutBlock = {
  heading: "Where I’ve been",
  body: [
    "I started as a visual designer at Bluelearn.in in Bangalore, from June 2022 to June 2023.",
    "At the University of Cincinnati Graduate College I was a graphic designer, from September 2024 to May 2025.",
    "In summer 2025 I was a UX design researcher at The Livewell Collaborative in Cincinnati.",
    "Then I worked as a UX/UI designer at Hi-fi Cincy LLC, from March to August 2026. Since September 2026 I have been a UX/UI designer at Vidasana Wellness.",
  ],
};

export const WHAT_I_STUDIED: AboutBlock = {
  heading: "What I studied",
  body: [
    "I earned a Bachelor of Engineering in Computer Engineering at Gujarati Technological University in Ahmedabad, from 2019 to 2023.",
    "Then I did a Master of Design in Human-Centered Technology Design at the University of Cincinnati, from September 2024 to April 2026.",
  ],
};

export const OFF_THE_CLOCK: AboutBlock = {
  heading: "Off the clock",
  body: ["Beyond design, you’ll usually find me watching films, trying new food, reading and napping."],
};

/** The photos, in layout order. Captions are the four that already exist; the other three have none. */
export type AboutPhoto = { src: string; caption?: string; alt: string };
const IMG = "/assets/aboutme/Images/";
export const ABOUT_PHOTOS: Record<"me" | "desk" | "kayak" | "grad" | "wall" | "stadium" | "cat", AboutPhoto> = {
  me: { src: IMG + "Image_1.jpg", caption: "Me", alt: "Me" },
  desk: { src: IMG + "Image_2.jpg", caption: "At my desk", alt: "At my desk" },
  kayak: { src: IMG + "Image_3.jpg", caption: "Kayaking", alt: "Kayaking" },
  grad: { src: IMG + "Image_5.jpg", caption: "Graduation", alt: "Graduation" },
  wall: { src: IMG + "Image_4.jpg", alt: "Photo of Dvija standing in front of a large wall of small tiles" },
  stadium: { src: IMG + "Image_6.jpg", alt: "A football stadium on a sunny day" },
  cat: { src: IMG + "Image_7.jpg", alt: "Illustration of a black cat among green trees" },
};
