import { useEffect, useState } from "react";

/** The phone breakpoint: the open book becomes a full-screen sheet below 700 px of window width. */
export const NARROW_QUERY = "(max-width: 699px)";

/** True while the window is narrower than 700 px; updates when the window is resized or the phone is turned. */
export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    const m = window.matchMedia(NARROW_QUERY);
    const on = () => setNarrow(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}

export default useNarrow;
