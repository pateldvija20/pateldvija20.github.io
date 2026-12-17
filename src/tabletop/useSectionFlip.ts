import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { nextStopOf, prevStopOf, sameStop, stopOf, turnDirection, type DeskView, type Stop } from "./deskState.ts";
import { snapshotLeftPage } from "./views/spread/spreadArt.ts";
import { FLIP_MS, flightEase, flipState, settleLift, takeTurnRequest, turnT, type Corner } from "./flip.ts";

/** One page turn between two stops of the open book (a section's spread, or a Work project's). `swapped` flips at the half, when the new spread's HTML replaces the old. */
type Seq = { id: number; from: Stop; to: Stop; swapped: boolean; /** Started by dragging the corner: the leaf is driven by the pointer (flipState.pull), not by a tween, until it is released. */ drag?: boolean };
type State = { view: DeskView; seq: Seq | null; turned: boolean; n: number };

/** The Work row open in the book right now (or kept open while on Play and About), so a turn draws the Work page with it open. */
let openRow = "";
export function rowOf(view: DeskView): string {
  if (view.kind !== "book") return "";
  return (view.section === "work" ? view.slug : view.keepRow) ?? "";
}

/**
 * What a stop's pages are drawn from (scene/caseHeroArt): `section:<name>` for the closed index, Playground and About, or a project's slug for
 * the Work spread with that row open (spreadArt paints its left page and the index with the row open).
 */
export const pageKey = (s: Stop) => s.slug ?? (s.section === "work" && openRow ? openRow : "section:" + s.section);

/** The cross-fade used where there is no leaf (reduced motion, the phone's sheets): out, swap, in. */
const FADE_OUT_MS = 170;
/** With the leaf, the new HTML comes in this long before the turn ends: the whole spread is drawn on the book, so the real one only has to replace it. */
const HANDOVER_MS = 40;
const FADE_TOTAL_MS = 170 + 260;

/** Hands the page textures the open row's live left page (where Billy & Buddy's coins came to rest), as a turn leaves the Work spread. */
function snapshotRow() {
  if (!openRow) return;
  const svg = document.querySelector<SVGSVGElement>(`.ws-lp[data-slug="${openRow}"] .ws-lp-art svg`);
  if (svg) snapshotLeftPage(openRow, svg);
}

function endTurn() {
  if (flipState.on) flipState.endedAt = performance.now();
  flipState.on = false;
  flipState.pull = null;
  flipState.fin = 0;
}

function derive(st: State, view: DeskView): State {
  const p = st.view;
  // Anything but the open book resets: opening, closing or going to a case shows its own view at once.
  if (view.kind !== "book" || p.kind !== "book") return { view, seq: null, turned: false, n: st.n };
  const at = stopOf(p)!;
  const to = stopOf(view)!;
  if (sameStop(at, to)) return { ...st, view };
  // A drag that was let go past the spine: the view follows it, and the same turn (already under way) goes on.
  if (st.seq?.drag && sameStop(st.seq.to, to)) return { view, seq: st.seq, turned: true, n: st.n };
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
  openRow = rowOf(cur.view);
    const leafRef = useRef(leaf);
  leafRef.current = leaf;
  const seqId = cur.seq?.id ?? 0;
  const curRef = useRef(cur);
  curRef.current = cur;
  // What a released drag has running (its tween and timers), so a new turn or an unmount can stop it.
  const rel = useRef<{ tween: gsap.core.Tween | null; timers: number[] }>({ tween: null, timers: [] });
  const stopRelease = () => {
    rel.current.tween?.kill();
    rel.current.timers.forEach((t) => window.clearTimeout(t));
    rel.current = { tween: null, timers: [] };
  };
  const dragging = !!cur.seq?.drag;

  useEffect(() => {
    if (!seqId) return;
    if (dragging) {
      // Driven by the pointer: nothing to start; the release (below) runs the rest.
      return () => {
        stopRelease();
        endTurn();
      };
    }
    const timers: number[] = [];
    let tween: gsap.core.Tween | null = null;
    const turn = leafRef.current;
    const from = cur.seq!.from;
    const to = cur.seq!.to;
    if (turn) {
      flipState.on = true;
      flipState.dir = turnDirection(from, to) || 1;
      flipState.r = 0;
      flipState.t = 0;
      flipState.lift = 0;
      flipState.leafFrames = 0;
      const req = takeTurnRequest(performance.now());
      flipState.corner = req.corner;
      flipState.peelA = req.a;
      flipState.peelB = req.b;
      flipState.fromSlug = pageKey(from);
      flipState.toSlug = pageKey(to);
      snapshotRow();
      // Raw time runs linearly; the paper's own ease (quick lift, slow fall, a settle) is applied to it in flip.ts.
      tween = gsap.to(flipState, {
        r: 1,
        duration: FLIP_MS / 1000,
        ease: "none",
        overwrite: true,
        onUpdate: () => {
          flipState.t = turnT(flipState.r);
          flipState.lift = settleLift(flipState.r);
        },
        onComplete: () => {
          flipState.t = 1;
          flipState.lift = 0;
          endTurn();
        },
      });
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
  /** Dragging a corner: `begin` starts a turn the pointer drives (false when there is no leaf, a turn is under way, or there is no page that way); `release` lets it go, finishing the turn (the caller has dispatched the stop change) or putting it back. */
  const drag = {
    begin(dir: 1 | -1, corner: Corner): boolean {
      const c = curRef.current;
      if (!leafRef.current || c.seq || c.view.kind !== "book") return false;
      const at = stopOf(c.view)!;
      const to = dir > 0 ? nextStopOf(at) : prevStopOf(at);
      if (!to) return false;
      flipState.on = true;
      flipState.dir = dir;
      flipState.r = 0;
      flipState.t = 0;
      flipState.lift = 0;
      flipState.corner = corner;
      flipState.fin = 0;
      flipState.finCommit = true;
      flipState.fromSlug = pageKey(at);
      flipState.toSlug = pageKey(to);
      flipState.leafFrames = 0;
      snapshotRow();
      setSt((s) => ({ ...s, seq: { id: s.n + 1, from: at, to, swapped: false, drag: true }, n: s.n + 1 }));
      return true;
    },
    release(commit: boolean) {
      const id = curRef.current.seq?.id;
      if (!id || !curRef.current.seq?.drag) return;
      stopRelease();
      const t0 = flipState.t;
      const goal = commit ? 1 : 0;
      flipState.finCommit = commit;
      flipState.fin = 0;
      // The same curve as a whole turn, over the part of it that is left; a fall back is a quick, calm settle.
      const ms = commit ? Math.max(420, FLIP_MS * (1 - t0) * 0.9) : 320 + 200 * t0;
      const tween = gsap.to(flipState, {
        fin: 1,
        duration: ms / 1000,
        ease: commit ? (x: number) => flightEase(x) : "power2.out",
        overwrite: true,
        onUpdate: () => {
          flipState.t = t0 + (goal - t0) * flipState.fin;
        },
        onComplete: () => {
          flipState.t = goal;
          endTurn();
        },
      });
      const timers: number[] = [];
      if (commit) timers.push(window.setTimeout(() => setSt((s) => (s.seq?.id === id ? { ...s, seq: { ...s.seq, swapped: true } } : s)), Math.max(0, ms - HANDOVER_MS)));
      timers.push(window.setTimeout(() => setSt((s) => (s.seq?.id === id ? { ...s, seq: null } : s)), ms));
      rel.current = { tween, timers };
    },
  };
  return {
    drag,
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
