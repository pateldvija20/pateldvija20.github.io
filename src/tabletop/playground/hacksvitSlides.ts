/**
 * HackSVIT's thumbnail slideshow (HacksvitThumb.tsx): the pictures the frame slides through and the pose it takes on each. Here, and not in the
 * component, so the page-turn copy of the Playground spread (scene/caseHeroArt.ts) draws the same first picture and the preloader knows them all.
 */
export const HS = "/assets/playground/hacksvit";
export const SLIDES: { src: string; zoom?: number; origin?: string }[] = [
  { src: `${HS}/wall.jpg` },
  { src: `${HS}/tote.jpg`, zoom: 1.4, origin: "50% 55%" },
  { src: `${HS}/poster-white.png` },
  { src: `${HS}/poster-blue.png` },
  { src: `${HS}/bottle-still.png` },
];
/** The frame's pose on each picture: x and y in cqw (of the thumbnail's width), tilt in degrees. */
export const POSES = [
  { x: 0, y: 0, r: 0 },
  { x: 2, y: -1.4, r: -1.5 },
  { x: -2.4, y: 1.2, r: 1.2 },
  { x: 1.6, y: 1.8, r: -1 },
  { x: -1.6, y: -1.6, r: 1.8 },
];
