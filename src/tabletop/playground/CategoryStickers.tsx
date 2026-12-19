import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { TAG_COLORS, type PlayTag } from "./projects.ts";
import "./categoryStickers.css";

gsap.registerPlugin(Draggable);

/**
 * The Playground's category stickers (Dvija, 15 Dec): one die-cut label per category, stuck at a tilt over the PLAYGROUND title
 * band only (Dvija, 15 Dec). Press one and it peels up (a corner curls, it lifts and grows its shadow); drag it anywhere on the spread;
 * let go and it slaps back down. A plain click (no drag) shows only that category's projects; clicked again, all of them. Positions are % of the spread; GSAP Draggable
 * moves them, so the spread's own scale is accounted for.
 */
// Three now (Dvija, 15 Dec), kept clear of the page-turn corners (the top 135 px squares at each end), which sit above them.
const STICKERS: { tag: PlayTag; x: number; y: number; r: number }[] = [
  { tag: "Projects", x: 24, y: 6, r: -7 },
  { tag: "Tool", x: 50, y: 15, r: 5 },
  { tag: "Exploration", x: 76, y: 6.5, r: -4 },
];

export default function CategoryStickers({ active, onPick }: { active: PlayTag | null; onPick: (tag: PlayTag) => void }) {
  const root = useRef<HTMLDivElement>(null);
  // Draggable is set up once, so it reads the latest handler from here.
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const d = reduced ? 0 : 1;
    const items = gsap.utils.toArray<HTMLElement>(".cs-sticker", el);
    const drags = items.map((s, i) => {
      const r = STICKERS[i].r;
      gsap.set(s, { rotation: r });
      let z = 10;
      return Draggable.create(s, {
        type: "x,y",
        bounds: el,
        zIndexBoost: false,
        // A press without a drag is a click: it narrows the Playground to this category (Dvija, 15 Dec).
        onClick() {
          pickRef.current(STICKERS[i].tag);
        },
        onPress() {
          document.documentElement.setAttribute("data-dragging", "");
          s.style.zIndex = String(++z + items.length);
          gsap.to(s, { scale: 1.08, rotation: r * 0.4, duration: 0.25 * d, ease: "back.out(2)" });
          gsap.to(s, { "--lift": 1, duration: 0.25 * d, ease: "power2.out" });
          // The corner peels back (categoryStickers.css: --peel drives the cut and the folded flap).
          gsap.to(s, { "--peel": 1, duration: 0.35 * d, ease: "power3.out" });
        },
        onDrag() {
          // A little sway with the drag direction, as if the sticker is held by a corner.
          gsap.to(s, { rotation: r * 0.4 + gsap.utils.clamp(-8, 8, this.deltaX * 0.6), duration: 0.3 * d, overwrite: "auto" });
        },
        onRelease() {
          document.documentElement.removeAttribute("data-dragging");
          gsap.to(s, { scale: 1, rotation: r, duration: 0.45 * d, ease: "elastic.out(1, 0.55)" });
          gsap.to(s, { "--lift": 0, duration: 0.18 * d, ease: "power2.in" });
          gsap.to(s, { "--peel": 0, duration: 0.3 * d, ease: "power2.in" });
        },
      })[0];
    });
    return () => {
      drags.forEach((g) => g.kill());
      document.documentElement.removeAttribute("data-dragging");
    };
  }, []);

  return (
    <div ref={root} className="cs-layer" role="group" aria-label="Show only one category" data-filtering={active ? "" : undefined}>
      {STICKERS.map((s) => (
        <div
          key={s.tag}
          className="cs-sticker"
          role="button"
          tabIndex={0}
          aria-pressed={active === s.tag}
          title={active === s.tag ? "Show all projects" : `Show only ${s.tag}`}
          data-active={active === s.tag ? "" : undefined}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            onPick(s.tag);
          }}
          style={{ left: `${s.x}%`, top: `${s.y}%`, "--bg": TAG_COLORS[s.tag].bg, "--ink": TAG_COLORS[s.tag].ink } as React.CSSProperties}
        >
          <span className="cs-body">
            <span className="cs-face">{s.tag}</span>
          </span>
          <span className="cs-curl" />
        </div>
      ))}
    </div>
  );
}
