import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { sameStop, stopOf, turnDirection, type DeskView, type Stop } from "./deskState.ts";
import { FLIP_MS, flipState } from "./flip.ts";

/** One page turn between two stops of the open book (a section's spread, or a Work project's). `swapped` flips at the half, when the new spread's HTML replaces the old. */
type Seq = { id: number; from: Stop; to: Stop; swapped: boolean };
type State = { view: DeskView; seq: Seq | null; turned: boolean; n: number };

/** What a stop's pages are drawn from (scene/caseHeroArt): the project's slug, or `section:<name>` for the index, Playground and About. */
export const pageKey = (s: Stop) => s.slug ?? "section:" + s.section;

/** The cross-fade used where there is no leaf (reduced motion, the phone's sheets): out, swap, in. */
const FADE_OUT_MS = 170;
/** With the leaf, the new HTML comes in this long before the turn ends: the whole spread is drawn on the book, so the real one only has to replace it. */
const HANDOVER_MS = 40;
const FADE_TOTAL_MS = 170 + 260;

function endTurn() {
  if (flipState.on) flipState.endedAt = performance.now();
  flipState.on = false;
}

function derive(st: State, view: DeskView): State {
  const p = st.view;
  // Anything but the open book resets: opening, closing or going to a case shows its own view at once.
  if (view.kind !== "book" || p.kind !== "book") return { view, seq: null, turned: false, n: st.n };
  const at = stopOf(p)!;
  const to = stopOf(view)!;
  if (sameStop(at, to)) return { ...st, view };
  // The stop changed while the book stayed open: turn the page. If a turn is already under way, go on from what is showing now.
  const from = st.seq ? (st.seq.swapped ? st.seq.to : st.seq.from) : at;
  if (sameStop(from, to)) return { view, seq: null, turned: true, n: st.n };
  return { view, seq: { id: st.n + 1, from, to, swapped: false }, turned: true, n: st.n + 1 };
}

/**
 * Turning the page of the open book from one section to another (Work index, each project, Playground, About; by arrow key,
 * swipe, page edge, or the browser's Back). The desk view changes at once (so the address follows); this hook decides what the HTML shows meanwhile: the old
 * section until the leaf is standing, the new one after, and nothing in between. `leaf` says whether the 3D leaf turns (it does not
 * under reduced motion, nor behind the phone's sheets): then the same hand-over is a quick cross-fade.
 */
export function useSectionFlip(view: DeskView, leaf: boolean) {
  const [st, setSt] = useState<State>(() => ({ view, seq: null, turned: false, n: 0 }));
  // Derived during render (not in an effect), so the new section's view never mounts for a frame before the old one is put back.
  let cur = st;
  if (st.view !== view) {
    cur = derive(st, view);
    setSt(cur);
  }
  const leafRef = useRef(leaf);
  leafRef.current = leaf;
  const seqId = cur.seq?.id ?? 0;

  useEffect(() => {
    if (!seqId) return;
    const timers: number[] = [];
    let tween: gsap.core.Tween | null = null;
    const turn = leafRef.current;
    const from = cur.seq!.from;
    const to = cur.seq!.to;
    if (turn) {
      flipState.on = true;
      flipState.dir = turnDirection(from, to) || 1;
      flipState.t = 0;
      flipState.fromSlug = pageKey(from);
      flipState.toSlug = pageKey(to);
      tween = gsap.to(flipState, { t: 1, duration: FLIP_MS / 1000, ease: "power2.inOut", overwrite: true, onComplete: () => endTurn() });
    }
    timers.push(
      window.setTimeout(() => setSt((s) => (s.seq?.id === seqId ? { ...s, seq: { ...s.seq, swapped: true } } : s)), turn ? FLIP_MS - HANDOVER_MS : FADE_OUT_MS),
      window.setTimeout(() => setSt((s) => (s.seq?.id === seqId ? { ...s, seq: null } : s)), turn ? FLIP_MS : FADE_TOTAL_MS),
    );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      tween?.kill();
      endTurn();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seqId]);

  const seq = cur.seq;
  return {
    /** The stop whose HTML to show while a turn is under way (null when none is). */
    stop: seq ? (seq.swapped ? seq.to : seq.from) : null,
    /** The old section's HTML is gone and the new one has not come yet. */
    hidden: !!seq && !seq.swapped,
    /** A turn is under way: ignore further turns, and no page edges to click. */
    busy: !!seq,
    /** A turn has happened since the book opened: the spread views skip their first-open entrance (the book is already open). */
    turned: cur.turned,
  };
}
