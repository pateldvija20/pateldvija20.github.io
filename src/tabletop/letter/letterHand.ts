/**
 * Where the envelope was picked up from (the desk pile or the About page), so the letter view can bring it in from that spot. Set by
 * whatever opens the letter just before it dispatches; null means it comes up from below (a direct address, or the book placement's
 * nav About). `from` is the on-screen box round it, `w` its own (unrotated) width in px, and `tucked` says it lies under the book, so it
 * slides out from under it before it turns (Dvija, 21 Dec).
 */
export const letterHand: { from: DOMRect | null; rot: number; w: number; tucked: boolean } = { from: null, rot: 0, w: 0, tucked: false };

/** Which way up the envelope lies on the desk (Dvija, 22 Dec): flap side at first; once put back it has flipped, and lies front up. */
export const envSide = { front: false };

/**
 * The stamp prints, kept for the visit so they are still there next time it is opened (Dvija: "your stamp prints stay"). One list per
 * surface that takes a stamp: the envelope's front and the inside of its flap (Dvija, 21 Dec).
 */
export type PrintSurfaceId = "env" | "flap" | "l0" | "l1" | "l2" | "pol";
/** Kept prints per surface: the envelope, its flap, and the letter's three panels and the polaroid (Dvija, 21 Dec). */
export const surfacePrints: Record<PrintSurfaceId, import("../playground/items/stamp/ink.ts").Print[]> = { env: [], flap: [], l0: [], l1: [], l2: [], pol: [] };
