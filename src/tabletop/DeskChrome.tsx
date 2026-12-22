import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DeskAction } from "./deskState.ts";
import type { Frame } from "./deskSpace.ts";
import { CONTACT_LINKS, MAIL_TO } from "./content.ts";
import StandbyPhone from "./standby/StandbyPhone.tsx";
import "./deskChrome.css";
import CloseX from "./CloseX.tsx";
import NavIcon from "./NavIcons.tsx";
import { deskLayout } from "./deskLayout.ts";
import { LETTER_IN_BOOK } from "./letter/placement.ts";

/**
 * The desk's own UI around the objects: the pill nav at the bottom (Projects, Play, About, CV, Contact and a light/dark switch; Dvija,
 * 14 Dec, after danieltriendl.com), the StandBy phone (standby/). An open book has no close cross (Dvija, 18 Dec): a click on the bare desk round it puts it back. Until the visitor uses
 * the switch, the desk follows the system's light or dark setting.
 */

// ---- theme -------------------------------------------------------------------------------------
export type Theme = "dark" | "light";
const KEY = "desk-theme";

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* storage blocked: fall through to the system setting */
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}
function applyTheme(t: Theme) {
  document.documentElement.dataset.deskTheme = t;
}
// Set before the first paint, so a light visitor never sees a dark flash.
if (typeof window !== "undefined") applyTheme(initialTheme());

// One theme for the whole page: the desk nav and the résumé viewer each have a switch, and both must show the same state.
let current: Theme = typeof window !== "undefined" ? initialTheme() : "dark";
const listeners = new Set<() => void>();
function setThemeAll(t: Theme) {
  if (t === current) return;
  current = t;
  applyTheme(t);
  listeners.forEach((l) => l());
}
if (typeof window !== "undefined") {
  // Follows the system's light or dark setting until the visitor picks one with a switch (then that choice is kept).
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      /* ignore */
    }
    setThemeAll(e.matches ? "light" : "dark");
  });
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current, () => current);
  const toggle = useCallback(() => {
    const next: Theme = current === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* not kept, still switched */
    }
    // Over a phone's page the whole screen is the page, so the switch cross-fades it (the desk's mats slide instead, see Mats.tsx).
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const page = document.querySelector(".ps-sheet, .pg-sheet-up");
    if (page && doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.dataset.themeFade = "";
      const vt = doc.startViewTransition(() => setThemeAll(next)) as { finished?: Promise<unknown> };
      void vt.finished?.finally(() => delete document.documentElement.dataset.themeFade);
    } else setThemeAll(next);
  }, []);
  return [theme, toggle] as const;
}

/** The theme switch's icon: a sun in the dark theme (switch to light), a moon in the light. */
export function ThemeIcon({ theme }: { theme: Theme }) {
  return theme === "dark" ? (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 2.2v1.9M10 15.9v1.9M2.2 10h1.9M15.9 10h1.9M4.5 4.5l1.3 1.3M14.2 14.2l1.3 1.3M4.5 15.5l1.3-1.3M14.2 5.8l1.3-1.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <path d="M16.2 12.4A6.6 6.6 0 0 1 7.6 3.8a6.6 6.6 0 1 0 8.6 8.6Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

// ---- contact cards ----------------------------------------------------------------------------
const linkOf = (label: string) => CONTACT_LINKS.find((l) => l.label === label)?.href ?? undefined;

/**
 * What Contact opens (Dvija, 14 Dec, after danieltriendl.com): two rounded cards stacked above the nav, a small label over big serif
 * links. "Say hi" holds the coffee chat and email, "Let’s connect" Twitter and LinkedIn.
 */
function ContactCards({ open, tab, onChat, onClose }: { open: boolean; tab: number; onChat: () => void; onClose: () => void }) {
  const t = open ? tab : -1;
  return (
    <div className="dc-contact" id="dc-contact" data-open={open || undefined} aria-hidden={open ? undefined : true}>
      <div className="dc-card">
        <span className="dc-card-label">Say hi!</span>
        <div className="dc-card-links">
          <button type="button" tabIndex={t} onClick={onChat}>
            Chat
          </button>
          <a href={`mailto:${MAIL_TO}`} tabIndex={t} onClick={onClose}>
            Email
          </a>
        </div>
      </div>
      <div className="dc-card">
        <span className="dc-card-label">Let’s connect</span>
        <div className="dc-card-links">
          <a href={linkOf("X")} target="_blank" rel="noreferrer" tabIndex={t} onClick={onClose}>
            Twitter
          </a>
          <a href={linkOf("LinkedIn")} target="_blank" rel="noreferrer" tabIndex={t} onClick={onClose}>
            LinkedIn
          </a>
        </div>
      </div>
    </div>
  );
}

// ---- nav ---------------------------------------------------------------------------------------
/** Tablets and phones, or a screen with no real hover: Contact's cards open on a tap only, never on hover. */
const tapOnly = () => deskLayout() === "tablet" || window.matchMedia("(hover: none)").matches;

export type NavKey = "work" | "playground" | "writing" | "about" | "resume" | "chat";
export const NAV: { key: NavKey; label: string; href: string; action: DeskAction }[] = [
  { key: "work", label: "Cases", href: "/work", action: { type: "openSection", section: "work" } },
  { key: "playground", label: "Play", href: "/playground", action: { type: "openSection", section: "playground" } },
  // Essay: the writing spread (Dvija, 18 Dec), between Play and About as in the book.
  { key: "writing", label: "Essay", href: "/writing", action: { type: "openSection", section: "writing" } },
  { key: "about", label: "About", href: "/about", action: LETTER_IN_BOOK ? { type: "openSection", section: "about" } : { type: "openLetter" } },
  { key: "resume", label: "CV", href: "/resume", action: { type: "openResume" } },
  { key: "chat", label: "Contact", href: "/contact", action: { type: "openChat" } },
];

/**
 * A rounded pill with the sections; the current one sits on a lighter pill that slides between items (as on danieltriendl.com).
 * Real links, so they open in a new tab with a modifier key; a plain click moves the desk instead of loading a page.
 */
/** Whether there is a page before and after the open one: on a phone, the arrows that stand in for the theme switch (Dvija, 18 Dec). */
type Steps = { prev: boolean; next: boolean } | null;

function Nav({ active, dispatch, tab, theme, toggle, busy, steps }: { active: NavKey | null; dispatch: (a: DeskAction) => void; tab: number; theme: Theme; toggle: () => void; busy: boolean; steps: Steps }) {
  const list = useRef<HTMLDivElement>(null);
  const [hi, setHi] = useState<{ x: number; w: number } | null>(null);
  const [hover, setHover] = useState<NavKey | null>(null);
  const [cards, setCards] = useState(false);
  // Contact's cards open on hover (Dvija, 18 Dec) and close a moment after the pointer leaves the nav and cards, so it can cross the gap.
  // A tap on a touch screen sends the hover first, so the click that follows keeps them open instead of toggling them shut.
  const cardsTimer = useRef(0);
  const byHover = useRef(false);
  const hoverCards = (on: boolean) => {
    window.clearTimeout(cardsTimer.current);
    if (on) {
      byHover.current = true;
      setCards(true);
    } else {
      cardsTimer.current = window.setTimeout(() => {
        byHover.current = false;
        setCards(false);
      }, 200);
    }
  };
  useEffect(() => () => window.clearTimeout(cardsTimer.current), []);
  useEffect(() => {
    if (!cards) byHover.current = false; // closed some other way (Esc, a click outside, a choice)
  }, [cards]);
  const nav = useRef<HTMLElement>(null);
  const at = hover ?? (cards ? "chat" : active);
  // Close the cards on Escape or a click anywhere else.
  useEffect(() => {
    if (!cards) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setCards(false);
    // A click outside only closes the cards (QA, 15 Dec): it is swallowed, so it does not also open what lies under it (the CV, a
    // book, the cup). The press, its release and its click all stop here.
    const down = (e: PointerEvent) => {
      if (nav.current?.contains(e.target as Node)) return;
      setCards(false);
      e.preventDefault();
      e.stopPropagation();
      const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("pointerup", swallow, { capture: true, once: true });
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => {
        window.removeEventListener("pointerup", swallow, true);
        window.removeEventListener("click", swallow, true);
      }, 600);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", down, true);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", down, true);
    };
  }, [cards]);
  useLayoutEffect(() => {
    const el = at ? list.current?.querySelector<HTMLElement>(`[data-key="${at}"]`) : null;
    setHi(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [at]);
  return (
    // Adaptive glass: Tinted while the desk (mat, paper, cover) is under the bar, Clear over an open book's plain background.
    <div className="dc-bar" data-glass={busy ? "tinted" : "clear"}>
    <nav className="dc-nav" aria-label="Sections" ref={nav} onMouseLeave={() => {
      setHover(null);
      if (byHover.current) hoverCards(false);
    }} onMouseEnter={() => window.clearTimeout(cardsTimer.current)}>
      <ContactCards
        open={cards}
        tab={tab}
        onClose={() => setCards(false)}
        onChat={() => {
          setCards(false);
          if (active !== "chat") dispatch({ type: "openChat" });
        }}
      />
      <div className="dc-nav-list" ref={list}>
        <span className="dc-nav-hi" aria-hidden="true" data-on={hi ? "" : undefined} data-soft={hover && hover !== active ? "" : undefined} style={hi ? { transform: `translateX(${hi.x}px)`, width: hi.w } : undefined} />
        {NAV.map((n) => (
          <a
            key={n.key}
            data-key={n.key}
            href={n.href}
            tabIndex={tab}
            aria-current={active === n.key ? "page" : undefined}
            data-solid={at === n.key ? "" : undefined}
            data-soft={at === n.key && hover && hover !== active ? "" : undefined}
            aria-expanded={n.key === "chat" ? cards : undefined}
            aria-controls={n.key === "chat" ? "dc-contact" : undefined}
            onMouseEnter={() => {
              setHover(n.key);
              // On tablets and phones (and any screen without a hover) Contact opens only when tapped (Dvija, 18 Dec).
              if (n.key === "chat") {
                if (!tapOnly()) hoverCards(true);
              }
              else if (byHover.current) hoverCards(false);
            }}
            onFocus={() => setHover(n.key)}
            onBlur={() => setHover(null)}
            onClick={(e) => {
              if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              // Contact opens the cards (chat, email, Twitter, LinkedIn) instead of going straight to the chat.
              if (n.key === "chat") {
                if (byHover.current) return setCards(true);
                return setCards((c) => !c);
              }
              setCards(false);
              if (active !== n.key) dispatch(n.action);
            }}
          >
            <NavIcon k={n.key} open={n.key === "work" && active === "work"} />
            <span className="dc-nav-label">{n.label}</span>
          </a>
        ))}
      </div>
    </nav>
      {steps ? (
        // On a phone with a page open, the arrows to the page before and after take the theme switch's place (Dvija, 18 Dec).
        <div className="dc-steps" role="group" aria-label="Pages">
          <button type="button" className="dc-step" tabIndex={tab} disabled={!steps.prev} aria-label="Previous page" onClick={() => dispatch({ type: "prevSection" })}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="dc-steps-rule" aria-hidden />
          <button type="button" className="dc-step" tabIndex={tab} disabled={!steps.next} aria-label="Next page" onClick={() => dispatch({ type: "nextSection" })}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      ) : (
        <button type="button" className="dc-theme-btn" onClick={toggle} tabIndex={tab} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Light mode" : "Dark mode"}>
          <ThemeIcon theme={theme} />
        </button>
      )}
    </div>
  );
}

export default function DeskChrome({
  shown,
  onDesk,
  phone = onDesk,
  open,
  active,
  frame,
  dispatch,
  steps = null,
}: {
  shown: boolean;
  onDesk: boolean;
  /** The phone shows: on the desk, and behind the open letter too, dimmed with the desk (Dvija, 21 Dec). */
  phone?: boolean;
  /** The open book's section, if a book is open: it shows the close cross at the window's top left. */
  open: string | null;
  /** The section the visitor is in, marked in the nav. */
  active: NavKey | null;
  frame: Frame;
  dispatch: (a: DeskAction) => void;
  /** On a phone with a page open: the page arrows, in the theme switch's place. */
  steps?: Steps;
}) {
  const [theme, toggle] = useTheme();
  return (
    // data-blocks-scene: a click on the menu, the theme switch or the close cross must not also reach the 3D desk under it
    // (the theme switch sits over the cup, which opened the chat too; Dvija, 15 Dec). Only the controls take pointers here.
    <div className="dc" data-blocks-scene data-shown={shown || undefined} data-phone-only={(!shown && phone) || undefined} aria-hidden={shown ? undefined : true}>
      <Nav active={active} dispatch={dispatch} tab={shown ? 0 : -1} theme={theme} toggle={toggle} busy={onDesk} steps={steps} />
      {/* The phone lies on the cutting mat, part of the desk: it hides with the desk when a book is selected (Dvija's mockup, 11 Dec). */}
      <StandbyPhone active={phone} frame={frame} />
      {/* The open book's way out (Dvija, 18 Dec): the glass cross, top left; clear, since the plain background is behind it. */}
      {shown && open ? <CloseX label="Close the book" glass="clear" onClick={() => dispatch({ type: "back" })} /> : null}
    </div>
  );
}
