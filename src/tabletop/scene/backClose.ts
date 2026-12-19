/**
 * Closing the book from its last page (Dvija, 12 Dec): the right half (the pages and the back board) swings over the spine onto the left,
 * so the book lies back cover up; it is picked up and rolled over onto its front while the dark behind it lifts; it lands with a small
 * settle; then it slides back to its place on the desk. TabletopApp and AboutSpread start it, DeskBook plays it. Pure: no React, no three.
 *
 * One continuous movement with weight (Dvija, 19 Dec: smooth and clear, not fast and cluttered): each beat eases out as the next eases
 * in, so nothing stops hard, and only one thing leads at a time.
 */
import { caseHero } from "../caseHero.ts";

export const backClose = {
  /** Under way (from the swing until the book is home). */
  on: false,
  /** When it started (performance.now()). */
  t0: 0,
  /** A lead-in before the swing (ms): on the iPad the open book shows only its right page, so it first draws back to both pages. */
  lead: 0,
};

/** Where the open book is shown, written by DeskBook each frame: the iPad's right page, or a phone's page sheet. */
export const backCloseWhere = { pad: false, phone: false };

/** The iPad's draw-back to the whole spread before the swing, as its opening comes forward from it (DeskBook). */
export const LEAD_MS = 700;

/** How far into the close it is, from the swing (negative during the lead-in). */
export function backCloseAge(now = performance.now()) {
  return now - backClose.t0 - backClose.lead;
}

/**
 * Starts the close from the back, called just before the view goes back to the desk (reduced motion keeps the plain cover close).
 * `section` is the spread being closed: its printed pages go on at once, so the first frame (the page meshes update before the book
 * does) never shows blank paper where the HTML was.
 */
export function startBackClose(section: string) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // A phone's open page is a sheet over the whole screen, which closes its own way (PhoneSheet): no swing from the back there.
  if (backCloseWhere.phone) return;
  backClose.on = true;
  backClose.t0 = performance.now();
  backClose.lead = backCloseWhere.pad ? LEAD_MS : 0;
  caseHero.slug = caseHero.leftSlug = caseHero.rightSlug = caseHero.frontSlug = caseHero.backSlug = "section:" + section;
  caseHero.mix = 1;
}

/** The swing: the cover hinge's close (DeskScene), slower and softer than a front-cover close (power2.inOut), with the halves' roles swapped. */
export const SWING_MS = 1400;
/** The dark starts to lift as the swing eases to rest, and is gone as the roll ends. */
export const DARK_AT = 1250;
export const DARK_MS = 1250;
/** The roll onto the front starts just after the swing has come to rest. */
export const ROLL_AT = 1500;
export const ROLL_MS = 1100;
/** The landing: a small settle once it is down. */
export const SETTLE_AT = ROLL_AT + ROLL_MS;
const SETTLE_MS = 320;
/** The slide home starts as it settles, on a set curve (not chased), so it glides without a second speed. */
export const SLIDE_AT = SETTLE_AT - 120;
const SLIDE_MS = 800;
/** When it is over: the book is home. */
export const END_MS = SLIDE_AT + SLIDE_MS;
/** The desk's own things (the standby phone, the tinted bar) come back a moment after the book is home. */
export const SETTLE_MS_AFTER = 200;

/** sine.inOut: even, so the turn is seen all the way over (not mostly edge-on); the dark's ease too (tabletop.css). */
export function inOutSine(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
}

/** power3.inOut. */
export function inOut3(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Where the close is at `e` ms: the roll (0..1), the lift off the desk (scene units), the dark (1..0) and the slide home (0..1). */
export function backCloseAt(e: number) {
  const roll = inOutSine((e - ROLL_AT) / ROLL_MS);
  // Picked up as it turns (highest mid-roll), then a small hop as it lands: it touches down, lifts a hair and settles.
  const r = Math.min(1, Math.max(0, (e - ROLL_AT) / ROLL_MS));
  const lift = 0.09 * Math.sin(Math.PI * r);
  const st = (e - SETTLE_AT) / SETTLE_MS;
  const hop = st > 0 && st < 1 ? 0.012 * Math.sin(Math.PI * st) * (1 - st) : 0;
  return {
    roll,
    lift: lift + hop,
    /** A touch larger while it is held up, as a lifted thing looks. */
    grow: 1 + 0.035 * Math.sin(Math.PI * r),
    dark: 1 - inOutSine((e - DARK_AT) / DARK_MS),
    slide: inOutSine((e - SLIDE_AT) / SLIDE_MS),
  };
}
