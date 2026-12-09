import type { Frame } from "../deskSpace.ts";
import { toPx, READ_CENTRE } from "../deskSpace.ts";
import { CREASE, CREASE_REACH, PAGE_H, creaseGradient, pxPerUnit } from "../crease.ts";

/**
 * The centre crease over an opaque spread view (the Work index, whose paper hides the 3D pages' own crease): it lies above its HTML.
 * Transparent views (a project's spread, Playground, About) show the 3D crease through and must not draw this one, or the two add up. It is sized from the same constants as the 3D pages' gutter (crease.ts) and centred on the spine (the open pose's centre,
 * where the 3D spine is), with the same `readFrame` the views use, so the two line up. pointer-events: none.
 */
export default function Crease({ frame, className }: { frame: Frame; className?: string }) {
  const k = pxPerUnit(frame.scale);
  const c = toPx(frame, READ_CENTRE.x, READ_CENTRE.y);
  const reach = CREASE_REACH * k;
  const h = PAGE_H * k;
  const lineW = Math.max(1, CREASE.lineW * k);
  const base = { position: "absolute", pointerEvents: "none", top: c.y - h / 2, height: h } as const;
  return (
    <div className={className ? `tt-crease ${className}` : "tt-crease"} aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <div style={{ ...base, left: c.x - reach, width: reach * 2, background: creaseGradient() }} />
      <div style={{ ...base, left: c.x - lineW / 2, width: lineW, background: `rgba(${CREASE.ink}, ${CREASE.line})` }} />
    </div>
  );
}
