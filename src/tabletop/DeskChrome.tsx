import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DeskAction } from "./deskState.ts";
import type { Frame } from "./deskSpace.ts";
import { CONTACT_LINKS, MAIL_TO } from "./content.ts";
import StandbyPhone from "./standby/StandbyPhone.tsx";
import "./deskChrome.css";

/**
 * The desk's own UI around the objects: the pill nav at the bottom (Projects, Play, About, CV, Contact and a light/dark switch; Dvija,
 * 14 Dec, after danieltriendl.com), the StandBy phone (standby/) and, while a book is open, the close cross. Until the visitor uses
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

/** Follows the system's light or dark setting until the visitor picks one with the switch (then that choice is kept). */
function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const on = () => {
      try {
        if (localStorage.getItem(KEY)) return;
      } catch {
        /* ignore */
      }
      setTheme(mq.matches ? "light" : "dark");
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const toggle = () =>
    setTheme((t) => {
      const next: Theme = t === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* not kept, still switched */
      }
      return next;
    });
  return [theme, toggle] as const;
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
export type NavKey = "work" | "playground" | "about" | "resume" | "chat";
const NAV: { key: NavKey; label: string; href: string; action: DeskAction }[] = [
  { key: "work", label: "Cases", href: "/work", action: { type: "openSection", section: "work" } },
  { key: "playground", label: "Play", href: "/playground", action: { type: "openSection", section: "playground" } },
  { key: "about", label: "About", href: "/about", action: { type: "openSection", section: "about" } },
  { key: "resume", label: "CV", href: "/resume", action: { type: "openResume" } },
  { key: "chat", label: "Contact", href: "/contact", action: { type: "openChat" } },
];

/**
 * A rounded pill with the sections; the current one sits on a lighter pill that slides between items (as on danieltriendl.com).
 * Real links, so they open in a new tab with a modifier key; a plain click moves the desk instead of loading a page.
 */
function Nav({ active, dispatch, tab, theme, toggle }: { active: NavKey | null; dispatch: (a: DeskAction) => void; tab: number; theme: Theme; toggle: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const [hi, setHi] = useState<{ x: number; w: number } | null>(null);
  const [hover, setHover] = useState<NavKey | null>(null);
  const [cards, setCards] = useState(false);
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
    <div className="dc-bar">
    <nav className="dc-nav" aria-label="Sections" ref={nav} onMouseLeave={() => setHover(null)}>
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
            aria-expanded={n.key === "chat" ? cards : undefined}
            aria-controls={n.key === "chat" ? "dc-contact" : undefined}
            onMouseEnter={() => setHover(n.key)}
            onFocus={() => setHover(n.key)}
            onBlur={() => setHover(null)}
            onClick={(e) => {
              if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              // Contact opens the cards (chat, email, Twitter, LinkedIn) instead of going straight to the chat.
              if (n.key === "chat") return setCards((c) => !c);
              setCards(false);
              if (active !== n.key) dispatch(n.action);
            }}
          >
            {n.label}
          </a>
        ))}
      </div>
    </nav>
      <button type="button" className="dc-theme-btn" onClick={toggle} tabIndex={tab} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Light mode" : "Dark mode"}>
        {theme === "dark" ? (
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10 2.2v1.9M10 15.9v1.9M2.2 10h1.9M15.9 10h1.9M4.5 4.5l1.3 1.3M14.2 14.2l1.3 1.3M4.5 15.5l1.3-1.3M14.2 5.8l1.3-1.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path d="M16.2 12.4A6.6 6.6 0 0 1 7.6 3.8a6.6 6.6 0 1 0 8.6 8.6Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </div>
  );
}

export default function DeskChrome({
  shown,
  onDesk,
  open,
  active,
  frame,
  dispatch,
}: {
  shown: boolean;
  onDesk: boolean;
  /** The open book's section, if a book is open: its menu item is marked, and the close cross shows. */
  open: string | null;
  /** The section the visitor is in, marked in the nav. */
  active: NavKey | null;
  frame: Frame;
  dispatch: (a: DeskAction) => void;
}) {
  const [theme, toggle] = useTheme();
  return (
    // data-blocks-scene: a click on the menu, the theme switch or the close cross must not also reach the 3D desk under it
    // (the theme switch sits over the cup, which opened the chat too; Dvija, 15 Dec). Only the controls take pointers here.
    <div className="dc" data-blocks-scene data-shown={shown || undefined} aria-hidden={shown ? undefined : true}>
      <Nav active={active} dispatch={dispatch} tab={shown ? 0 : -1} theme={theme} toggle={toggle} />
      {/* The phone lies on the cutting mat, part of the desk: it hides with the desk when a book is selected (Dvija's mockup, 11 Dec). */}
      <StandbyPhone active={onDesk} frame={frame} />
      {open ? (
        <button type="button" className="dc-close" onClick={() => dispatch({ type: "back" })} tabIndex={shown ? 0 : -1} aria-label="Close the book" title="Close the book">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden>
            <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
