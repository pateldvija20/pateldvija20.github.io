import { useRef, type ReactNode } from "react";
import "./phoneSheet.css";

/**
 * The phone presentation of an open book page: a full-screen sheet that slides up over the desk (350 ms, instant under
 * reduced motion), with a grab handle, a Back control, a body that scrolls on its own and an optional footer bar.
 * `onSwipe(-1 | 1)` is called for a horizontal swipe on the body (right = -1, previous; left = 1, next).
 */
export default function PhoneSheet({
  label,
  onBack,
  backLabel = "Back",
  children,
  footer,
  className,
  onSwipe,
  scrollKey,
}: {
  label: string;
  onBack: () => void;
  backLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  onSwipe?: (dir: -1 | 1) => void;
  /** Changing this scrolls the body back to the top (a new page in the same sheet). */
  scrollKey?: string | number;
}) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  return (
    <div className={className ? `ps-sheet ${className}` : "ps-sheet"} data-blocks-scene role="region" aria-label={label}>
      <div className="ps-grab" aria-hidden />
      <div className="ps-bar">
        <button type="button" className="ps-back" onClick={onBack}>
          <span aria-hidden>←</span> {backLabel}
        </button>
      </div>
      <div
        className="ps-body"
        key={scrollKey}
        onPointerDown={(e) => {
          if (onSwipe) start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s || s.id !== e.pointerId || !onSwipe) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
      >
        {children}
      </div>
      {footer ? <div className="ps-foot">{footer}</div> : null}
    </div>
  );
}
