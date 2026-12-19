/**
 * The glide between the desk and tablet portrait layouts, following the window as it is dragged (Dvija, 18 Dec: "follows the drag").
 *
 * The window's shape drives it: wide windows (BLEND_WIDE, 1.25 : 1 and wider) are pure desk, upright ones (BLEND_TALL, 0.8 : 1 and
 * taller) pure tablet. In between, every object sits part-way between where each layout would draw it at this window size, in window
 * px: halfway between the two shapes, halfway there. Drag back and it goes back. Nothing plays by itself.
 *
 * The layout switch itself (deskLayout.ts, at square) only changes which frame draws the scene; since the blend is worked out in window px,
 * the objects are in the same place on either side of it. (Tablet ↔ phone glides the same way, by width: tabletPlaces.ts.)
 */
import { deskFrameAs, toDesk, toPx } from "./deskSpace.ts";
import { deskLayout, type DeskLayout } from "./deskLayout.ts";

export type MoveId = "mats" | "resume" | "book" | "clock" | "cup";

/** Window shape (width / height) at and above which it is all desk, and at and below which it is all tablet. */
export const BLEND_WIDE = 1.25;
export const BLEND_TALL = 0.8;

/** 0 = the desk layout, 1 = tablet portrait, eased; part-way while the window is between the two shapes. */
export function blendMix(vw: number, vh: number): number {
  if (!(vw > 0 && vh > 0)) return deskLayout() === "tablet" ? 1 : 0;
  const a = vw / vh;
  const t = Math.min(1, Math.max(0, (BLEND_WIDE - a) / (BLEND_WIDE - BLEND_TALL)));
  return t * t * (3 - 2 * t);
}

/** A place: centre in desk px of its own layout, turn in degrees clockwise, and `k` its size against its desk size (1 if left out). */
export type Place = { x: number; y: number; rot: number; k?: number };

/**
 * Where an object is drawn now, in the CURRENT layout's desk px: its desk place and its tablet place, each as its own layout draws it at
 * this window size, blended in window px by blendMix. `scale` is its size against its desk size in the current frame's terms.
 * `places` gives its rest place in each layout. Outside the blend it is simply the current layout's place.
 */
export function carried(
  _id: MoveId,
  places: (layout: DeskLayout) => Place,
  vw: number = window.innerWidth,
  vh: number = window.innerHeight,
): Place & { scale: number; active: boolean } {
  const cur = deskLayout();
  const here = places(cur);
  const u = blendMix(vw, vh);
  if (u <= 0 || u >= 1) return { ...here, scale: here.k ?? 1, active: false };
  const fCur = deskFrameAs(cur, vw, vh);
  const fD = deskFrameAs("desk", vw, vh);
  const fT = deskFrameAs("tablet", vw, vh);
  const d = places("desk");
  const t = places("tablet");
  const pd = toPx(fD, d.x, d.y);
  const pt = toPx(fT, t.x, t.y);
  const at = toDesk(fCur, pd.x + (pt.x - pd.x) * u, pd.y + (pt.y - pd.y) * u);
  // Sizes in window px per desk px, blended, then said in the current frame.
  const sd = fD.scale * (d.k ?? 1);
  const st = fT.scale * (t.k ?? 1);
  // Turn the short way round.
  let dr = t.rot - d.rot;
  dr = ((((dr + 180) % 360) + 360) % 360) - 180;
  return { x: at.x, y: at.y, rot: d.rot + dr * u, scale: (sd + (st - sd) * u) / fCur.scale, active: true };
}
