import { useLayoutEffect, type RefObject } from "react";
import { attachBottles, type FxEnv } from "./fx/bottles.ts";
import { attachCard, type CardMode } from "./fx/card.ts";
import { installAudioUnlock } from "./fx/coinAudio.ts";
import { attachCoins } from "./fx/coins.ts";
import { onJarFrame } from "./fx/coinPhysics.ts";
import { setLeftHot, svgPoint } from "./leftHot.ts";
import type { SpreadSlug } from "./spreadContent.ts";

/**
 * The left pages' effects: Greenera's bottles dissolve into colour, Billy & Buddy's coins are pushed about (and clink), Bind Desk's card rises
 * out of the box. The same LeftPage is the spread's left page, the Work index's (one of four stacked, only the top one live) and the phone sheet's
 * (still: taps work, the card does not play). Everything is driven by window pointer events mapped through the art's own matrix, because the
 * pictures take no pointer (.sp and .ws-left are pointer-events: none). Nothing re-renders React per frame.
 */

const reducedNow = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function useLeftFx(slug: SpreadSlug, root: RefObject<HTMLDivElement | null>, fxHost: RefObject<HTMLDivElement | null>) {
  // A layout effect, so the card is on its folder before the first paint rather than flashing in place.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const lp = el.closest<HTMLElement>(".ws-lp");
    const mode: CardMode = lp ? "index" : el.closest(".sp-fit") ? "sheet" : "spread";
    const env: FxEnv = { shown: () => (lp ? lp.dataset.state === "top" : true), reduced: reducedNow };
    const off: (() => void)[] = [];
    if (slug === "solace") {
      const svg = el.querySelector<SVGSVGElement>("svg.gr-art");
      if (svg && fxHost.current) off.push(attachBottles(svg, fxHost.current, env));
      if (svg && lp) {
        const bottles = [...svg.querySelectorAll<SVGGElement>("g.gr-bottle")];
        off.push(
          setLeftHot(lp, (x, y) =>
            bottles.some((b) => {
              const r = b.getBoundingClientRect();
              return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
            }),
          ),
        );
      }
    } else if (slug === "billy-and-buddy") {
      const svg = el.querySelector<SVGSVGElement>("svg.bi-art");
      if (svg) {
        off.push(attachCoins(svg, env, mode, lp));
        if (lp)
          off.push(
            setLeftHot(lp, (x, y) => {
              const p = svgPoint(svg, x, y);
              return !!p && onJarFrame(p.x, p.y);
            }),
          );
        off.push(installAudioUnlock());
      }
    } else if (slug === "bind-desk") {
      off.push(attachCard(el, mode, env));
    }
    return () => off.forEach((f) => f());
  }, [slug, root, fxHost]);
}
