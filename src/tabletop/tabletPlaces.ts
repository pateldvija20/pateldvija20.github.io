/**
 * Where each object lies in the "tablet" layout (deskLayout.ts) for one window: the tablet column, gliding into the phone arrangement as
 * the window narrows (Dvija, 18 Dec, Figma 343:4256 "Phone / Desk", 375 x 812, layout only).
 *
 * From PHONE_START (557 px) down to PHONE_END (375 px) wide, each object moves step by step from its tablet place to its phone place, by
 * width: halfway between the two widths, halfway there. Below 375 px the phone arrangement scales with the width.
 * Object sizes keep their ratios to one another everywhere; only how big they all are (`k`, against their desk size) changes. On a phone
 * that size is PHONE_SIZES.B, picked by Dvija on 18 Dec after comparing A, B and C on the site.
 *
 * Places come back in the tablet frame's desk px (deskFrame at that window), so everything is still drawn through the one frame.
 */
import { deskFrame, toDesk } from "./deskSpace.ts";
import { TABLET_BOOK, TABLET_CLOCK, TABLET_COASTER, TABLET_RESUME } from "./deskLayout.ts";

export const PHONE_START = 557;
export const PHONE_END = 375;
/** The phone frame's size, px. */
const REF = { w: 375, h: 812 };

/**
 * How big the objects are on a 375 px phone: window px per desk px. A is the frame's own size (the book ~370 px wide, objects running off
 * the edges), B a bit smaller (~300 px), C mostly on screen (~240 px).
 */
export const PHONE_SIZES = { A: 0.61, B: 0.495, C: 0.396 } as const;
export type PhoneSize = keyof typeof PHONE_SIZES;

/** The size Dvija picked after comparing all three on the site (18 Dec): B. */
export function phoneSize(): PhoneSize {
  return "B";
}

/**
 * The phone places, read off the frame (window px on its 375 x 812 screen; centre and turn, clockwise degrees). The clock, cup and résumé
 * are one pasted screenshot in the file, so theirs are measured from the picture; the book's is its own layer (corner 98, 340, 370 x 461).
 */
const PHONE = {
  clock: { x: 105, y: 95, rot: -15 },
  // The cup up beside the clock, and the book brought in, almost centred, so its role shows; the résumé and book raised to close the
  // empty band under the clock and cup (Dvija, 18 Dec).
  coaster: { x: 314, y: 138, rot: 0 },
  resume: { x: 146, y: 418, rot: -2 },
  book: { x: 214, y: 468, rot: -6.6 },
};

/** 0 at 557 px and wider (the tablet column), 1 at 375 px and narrower (the phone frame), eased. */
export function phoneMix(vw: number): number {
  if (!(vw < PHONE_START)) return 0;
  const t = Math.min(1, (PHONE_START - vw) / (PHONE_START - PHONE_END));
  return t * t * (3 - 2 * t);
}

export type TabletId = keyof typeof PHONE;
export type TabletPlace = { x: number; y: number; rot: number; k: number };

const TABLET: Record<TabletId, { x: number; y: number; rot: number }> = {
  clock: { x: TABLET_CLOCK.x, y: TABLET_CLOCK.y, rot: TABLET_CLOCK.rot },
  coaster: { x: TABLET_COASTER.x, y: TABLET_COASTER.y, rot: 0 },
  resume: { x: TABLET_RESUME.x, y: TABLET_RESUME.y, rot: TABLET_RESUME.rot },
  book: { x: TABLET_BOOK.x, y: TABLET_BOOK.y, rot: TABLET_BOOK.rotDeg },
};

/** One object's place in the tablet layout at this window (desk px of the tablet frame; `k` its size against its desk size). */
export function tabletPlace(id: TabletId, vw: number, vh: number, size: PhoneSize = phoneSize()): TabletPlace {
  const t = TABLET[id];
  const m = phoneMix(vw);
  if (m === 0) return { ...t, k: 1 };
  const f = deskFrame(vw, vh);
  const p = PHONE[id];
  // The phone place on this window: across with the width, down with the height; the size with the width.
  const at = toDesk(f, (p.x * vw) / REF.w, (p.y * vh) / REF.h);
  const kPhone = (PHONE_SIZES[size] * vw) / REF.w / f.scale;
  return { x: t.x + (at.x - t.x) * m, y: t.y + (at.y - t.y) * m, rot: t.rot + (p.rot - t.rot) * m, k: 1 + (kPhone - 1) * m };
}
