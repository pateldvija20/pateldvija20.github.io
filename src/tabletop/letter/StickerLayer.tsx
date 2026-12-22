import { useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import type { Frame } from "../deskSpace.ts";
import { useTheme } from "../playground/items/stamp/ink.ts";
import { StickerFace, StickerStyles, aspectOf } from "./StickerFace.tsx";
import { kindOf, move, stickers, stickersRevealed, subscribe, type Stuck } from "./stickerStore.ts";
import "./letter.css";

/**
 * The stickers left on the desk by the open letter (Dvija, 21 Dec): they lie where they landed, saved across visits, and each can be
 * peeled up and put down somewhere else (as on the Stickers piece's cutting mat). Placed in desk px, so they stay on the same spot of the
 * desk at any window size, and lean with the desk. Only shown over the bare desk and while the letter is open; an open book or another
 * view hides them.
 */
export default function StickerLayer({ frame, shown }: { frame: Frame; shown: boolean }) {
  const list = useSyncExternalStore(subscribe, stickers, stickers);
  const revealed = useSyncExternalStore(subscribe, stickersRevealed, stickersRevealed);
  const theme = useTheme();
  const [held, setHeld] = useState<{ uid: string; x: number; y: number } | null>(null);
  const grab = useRef<{ uid: string; dx: number; dy: number; id: number } | null>(null);

  const toDesk = (cx: number, cy: number) => ({ x: (cx - frame.ox) / frame.scale, y: (cy - frame.oy) / frame.scale });

  const down = (e: ReactPointerEvent<HTMLDivElement>, s: Stuck) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toDesk(e.clientX, e.clientY);
    grab.current = { uid: s.uid, dx: s.x - p.x, dy: s.y - p.y, id: e.pointerId };
    setHeld({ uid: s.uid, x: s.x, y: s.y });
  };
  const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    const p = toDesk(e.clientX, e.clientY);
    setHeld({ uid: g.uid, x: p.x + g.dx, y: p.y + g.dy });
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    grab.current = null;
    const p = toDesk(e.clientX, e.clientY);
    move(g.uid, Math.min(1480, Math.max(20, p.x + g.dx)), Math.min(980, Math.max(20, p.y + g.dy)));
    setHeld(null);
  };

  if (!list.length) return null;
  return (
    <div className="lsk-layer" data-shown={(shown && revealed) || undefined} aria-hidden>
      <StickerStyles />
      {list.map((s) => {
        const kind = kindOf(s.kind);
        if (!kind) return null;
        const at = held?.uid === s.uid ? held : s;
        const w = s.w * frame.scale;
        const h = w * aspectOf(kind);
        return (
          <div
            key={s.uid}
            className="lsk-stuck"
            data-held={held?.uid === s.uid || undefined}
            data-cursor-keep
            style={{
              width: w,
              height: h,
              zIndex: held?.uid === s.uid ? 999 : s.z,
              transform: `translate(${frame.ox + at.x * frame.scale - w / 2}px, ${frame.oy + at.y * frame.scale - h / 2}px) rotate(${s.r}deg)`,
            }}
            onPointerDown={(e) => down(e, s)}
            onPointerMove={drag}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <span className="lsk-lift">
              <StickerFace kind={kind} theme={theme} glint delay={-((s.z * 610) % 11000)} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
