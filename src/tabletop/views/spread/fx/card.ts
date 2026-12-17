import gsap from "gsap";
import { caseHero } from "../../../caseHero.ts";
import { flipState } from "../../../flip.ts";
import { bindDeskCardUp, setBindDeskCardUp } from "../spreadArt.ts";
import { BIND_DESK_PAGE } from "../spreadContent.ts";
import { IDENTITY, folderMatrix, lerpMatrix, matrixCss, type Mat } from "./cardFlight.ts";
import type { FxEnv } from "./bottles.ts";

/**
 * Bind Desk's card rising out of the box. The card (.bd-card) is laid out at its final place; its starting transform lays it flat on the grey
 * folder (cardFlight.ts), grey showing over the poster. Playing it lifts the card out of the box, straightens it, grows it to its rectangle
 * and fades the grey away to the video. The grey folder itself is not drawn (BoxArt leaves it out).
 */

export type CardMode = "spread" | "index" | "sheet";

const DELAY_MS = 120;
/** Watches for the book leaving Bind Desk after its spread has gone (module-wide: one spread at a time). */
let resetTimer = 0;

export function attachCard(root: HTMLElement, mode: CardMode, env: FxEnv): () => void {
  const card = root.querySelector<HTMLElement>(".bd-card");
  const grey = card?.querySelector<HTMLElement>(".bd-card-grey");
  if (!card || !grey) return () => {};
  const c = BIND_DESK_PAGE.card;
  const FW = 1238.5;
  const FH = 1601.16;
  const rect = { x: (FW - c.w) / 2, y: FH / 2 + c.centreOffset - c.h / 2, w: c.w, h: c.h };
  const from: Mat = folderMatrix(rect, { x: BIND_DESK_PAGE.box.x, y: BIND_DESK_PAGE.box.y });
  const proxy = { pos: 0, shape: 0, grey: 1 };
  let tl: gsap.core.Timeline | null = null;
  let wait = 0;
  let rafWait = 0;
  let disposed = false;

  const apply = () => {
    card.style.transform = matrixCss(lerpMatrix(from, IDENTITY, proxy.pos, proxy.shape));
    grey.style.opacity = String(proxy.grey);
  };
  const setFolder = () => {
    tl?.kill();
    tl = null;
    window.clearTimeout(wait);
    cancelAnimationFrame(rafWait);
    proxy.pos = proxy.shape = 0;
    proxy.grey = 1;
    card.dataset.rise = "wait";
    apply();
  };
  const setFinal = () => {
    tl?.kill();
    tl = null;
    proxy.pos = proxy.shape = 1;
    proxy.grey = 0;
    card.style.transform = "";
    grey.style.opacity = "0";
    delete card.dataset.rise;
  };
  const play = () => {
    if (disposed) return;
    if (env.reduced()) return setFinal();
    card.dataset.rise = "go";
    tl = gsap
      .timeline({
        onUpdate: apply,
        onComplete: () => {
          setFinal();
          // The 3D book's page now shows the card risen too, so leaving for the case study (or turning away) keeps it as it was.
          if (mode === "spread") setBindDeskCardUp(true);
        },
      })
      .to(proxy, { pos: 1, duration: 1.3, ease: "power3.out" }, 0)
      .to(proxy, { shape: 1, duration: 1.45, ease: "expo.out" }, 0.05)
      .to(proxy, { grey: 0, duration: 0.85, ease: "power1.inOut" }, 0.3);
  };

  /** Back into the box from wherever the card is (the index, when the pointer leaves Bind Desk's row). */
  const lower = () => {
    tl?.kill();
    card.dataset.rise = "go";
    tl = gsap
      .timeline({ onUpdate: apply, onComplete: () => void (card.dataset.rise = "wait") })
      .to(proxy, { grey: 1, duration: 0.35, ease: "power1.inOut" }, 0)
      .to(proxy, { pos: 0, shape: 0, duration: 0.7, ease: "power2.inOut" }, 0.1);
  };

  /** The page has settled once no page turn is running and the last one ended a moment ago. */
  const whenSettled = (go: () => void) => {
    const t0 = performance.now();
    const check = () => {
      if (disposed) return;
      const now = performance.now();
      const settled = !flipState.on && now - flipState.endedAt > 260;
      if (settled || now - t0 > 4000) wait = window.setTimeout(go, DELAY_MS);
      else rafWait = requestAnimationFrame(check);
    };
    check();
  };

  let stop = () => {};
  if (mode === "sheet" || env.reduced()) {
    setFinal();
  } else if (mode === "spread") {
    window.clearInterval(resetTimer);
    if (bindDeskCardUp()) {
      // Back from the case-study page: the card was already up when the visitor left, so it stays up.
      setFinal();
    } else {
      setFolder();
      whenSettled(play);
    }
    stop = () => {
      // Once the book has moved on from Bind Desk (no turn running and it is no longer the left page), the card goes back in its box, so the
      // next visit turns in on the grey folder and rises again. On the case-study page Bind Desk is still the left page, so it stays up there.
      window.clearInterval(resetTimer);
      resetTimer = window.setInterval(() => {
        if (flipState.on || caseHero.leftSlug === "bind-desk") return;
        window.clearInterval(resetTimer);
        setBindDeskCardUp(false);
      }, 250);
    };
  } else {
    // The Work index stacks every left page. At rest Bind Desk's page shows the grey card still in the box; the card rises only while its
    // row is hovered (data-hot on the page), and sinks back into the box when the pointer leaves the row.
    const lp = card.closest<HTMLElement>(".ws-lp");
    const live = () => lp?.dataset.state === "top" && lp?.dataset.hot === "true";
    let was = false;
    const onChange = () => {
      const now = live();
      if (now === was) return;
      was = now;
      if (now) {
        setFolder();
        play();
      } else if (lp?.dataset.state === "top" && !env.reduced()) lower();
      else setFolder();
    };
    setFolder();
    if (lp) {
      const mo = new MutationObserver(onChange);
      mo.observe(lp, { attributes: true, attributeFilter: ["data-state", "data-hot"] });
      stop = () => mo.disconnect();
    }
    onChange();
  }

  return () => {
    disposed = true;
    stop();
    tl?.kill();
    window.clearTimeout(wait);
    cancelAnimationFrame(rafWait);
    card.style.transform = "";
    grey.style.opacity = "";
  };
}
