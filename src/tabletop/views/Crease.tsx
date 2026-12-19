import { useEffect, useState } from "react";
import type { Frame } from "../deskSpace.ts";
import { toPx, READ_CENTRE } from "../deskSpace.ts";
import { CREASE, PAGE_H, PAGE_W, gutterGradient, pxPerUnit } from "../crease.ts";
import { isDarkPage } from "../paper.ts";

/** Re-renders when the desk's light/dark theme changes (a section's right page, and so its light, follows it). */
function useDeskTheme() {
  const [, bump] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => bump((n) => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-desk-theme"] });
    return () => mo.disconnect();
  }, []);
}

/**
 * The spread's light over an opaque spread view (Work, Playground, About, Writing hide the 3D pages and so their gutter): the shade into
 * the spine, the highlight beside it, the soft sheen across each page and the fine fold line. Drawn from the same profile as the 3D book's
 * own (crease.ts `gutterGradient`), for the same pages (`pageKey`, as paper.ts knows them), and centred on the spine with the views'
 * `readFrame`, so the light is the same before, during and after a page turn. pointer-events: none.
 */
export default function Crease({ frame, pageKey, className }: { frame: Frame; pageKey: string; className?: string }) {
  useDeskTheme();
  const k = pxPerUnit(frame.scale);
  const c = toPx(frame, READ_CENTRE.x, READ_CENTRE.y);
  const w = PAGE_W * k;
  const h = PAGE_H * k;
  const darkL = isDarkPage(pageKey, "left");
  const darkR = isDarkPage(pageKey, "right");
  const lineW = Math.max(1, CREASE.lineW * k);
  const line = darkL || darkR ? "color-mix(in srgb, var(--black-100) 22%, transparent)" : `rgba(${CREASE.ink}, ${CREASE.line})`;
  const base = { position: "absolute", pointerEvents: "none", top: c.y - h / 2, height: h } as const;
  return (
    <div className={className ? `tt-crease ${className}` : "tt-crease"} aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <div style={{ ...base, left: c.x - w, width: w * 2, background: gutterGradient(darkL, darkR) }} />
      <div style={{ ...base, left: c.x - lineW / 2, width: lineW, background: line }} />
    </div>
  );
}
