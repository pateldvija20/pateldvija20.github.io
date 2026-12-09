import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import gsap from "gsap";
import { CALENDLY_URL, CONTACT_LINKS, MAIL_TO } from "../content.ts";
import { cleanName, nextStep, type ChatStep } from "../chatScript.ts";
import { DP_PER_UNIT, toDesk } from "../deskSpace.ts";
import { chatCup, chatCupLayout, cupRef, sleeveInk } from "../scene/cupState";
import type { ViewProps } from "../views.ts";
import "./chatPanel.css";

/**
 * The contact chat (iMessage look). The visitor answers, the replies come back: first name (written on the cup's sleeve),
 * a coffee-chat question, then an email and a message, which go to the same /api/contact endpoint the shelf used. All
 * visitor text is rendered as text nodes, never as markup. The panel is only the bubbles and the input, in the middle of the
 * window over a dimmed desk (a click on the dimmed desk or Esc closes it; a small corner button is the visible way out). While it
 * is open the cup, lid on, rises and stands up beside the panel, seen from the side, with the visitor's name on its sleeve.
 * The step machine is chatScript's; the email is a second turn inside its "askMessage" step.
 */

type Msg =
  | { id: number; from: "me" | "them"; kind: "text"; text: string }
  | { id: number; from: "them"; kind: "typing" }
  | { id: number; from: "them"; kind: "link"; text: string; href: string }
  | { id: number; from: "them"; kind: "links" }
  | { id: number; from: "them"; kind: "failed" };
type NewMsg = Msg extends infer M ? (M extends { id: number } ? Omit<M, "id"> : never) : never;

type Payload = { firstName: string; email: string; project: string };

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const say = (t: string): NewMsg => ({ from: "them", kind: "text", text: t });

/** Rise and stand up to the side view while the panel comes in (final state at once under reduced motion); undone on close. */
function useCupMotion() {
  useLayoutEffect(() => {
    gsap.killTweensOf(cupRef);
    gsap.killTweensOf(sleeveInk, "p");
    if (reducedMotion()) cupRef.lift = 1;
    else gsap.to(cupRef, { lift: 1, duration: 1.5, ease: "power2.inOut" });
    return () => {
      gsap.killTweensOf(cupRef);
      gsap.killTweensOf(sleeveInk, "p");
      if (reducedMotion()) {
        cupRef.lift = 0;
        sleeveInk.p = 0;
        sleeveInk.name = "";
        return;
      }
      // Back to the desk: lower the cup, and rub the name off the sleeve.
      gsap.to(cupRef, { lift: 0, duration: 0.9, ease: "power2.inOut" });
      gsap.to(sleeveInk, {
        p: 0,
        duration: 0.5,
        ease: "power1.in",
        onComplete: () => {
          sleeveInk.name = "";
        },
      });
    };
  }, []);
}

/** Writes the cleaned name on the sleeve, as the shelf did: the handwriting face first, then the strokes laid down in order. */
function writeOnSleeve(name: string) {
  gsap.killTweensOf(sleeveInk, "p");
  if (reducedMotion()) {
    sleeveInk.name = name;
    sleeveInk.p = 1;
    return;
  }
  sleeveInk.p = 0;
  const go = () => {
    sleeveInk.name = name;
    gsap.to(sleeveInk, { p: 1, duration: 0.9 + Array.from(name).length * 0.3, ease: (x: number) => 0.3 * x + 0.7 * x * x });
  };
  const load = document.fonts?.load('700 64px "Caveat"');
  if (load) load.then(go, go);
  else go();
}

export default function ChatPanel({ dispatch, frame }: ViewProps) {
  useCupMotion();

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [step, setStep] = useState<ChatStep>("askName");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [slidIn, setSlidIn] = useState(() => reducedMotion());
  const id = useRef(0);
  const timers = useRef<number[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const panelEl = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const greeted = useRef(false);
  // What has been collected so far: the cleaned name, the email once given, and what a retry sends.
  const who = useRef<{ name: string; email: string | null; payload: Payload | null }>({ name: "", email: null, payload: null });

  const withoutTyping = (cur: Msg[]) => cur.filter((x) => x.kind !== "typing");
  const push = useCallback((m: NewMsg) => {
    id.current += 1;
    const mid = id.current; // read now: React may run the updater later, and twice in development
    setMsgs((cur) => [...withoutTyping(cur), { ...m, id: mid } as Msg]);
  }, []);
  const typing = useCallback(() => {
    id.current += 1;
    const mid = id.current;
    setMsgs((cur) => [...withoutTyping(cur), { id: mid, from: "them", kind: "typing" }]);
  }, []);

  /** The replies, one after another, each after a short typing pause (none under reduced motion). */
  const reply = useCallback(
    (items: NewMsg[]) => {
      if (reducedMotion()) {
        items.forEach((m) => push(m));
        return;
      }
      setBusy(true);
      let t = 0;
      items.forEach((m, i) => {
        timers.current.push(window.setTimeout(() => mounted.current && typing(), t));
        t += i === 0 ? 650 : 800;
        timers.current.push(
          window.setTimeout(() => {
            if (!mounted.current) return;
            push(m);
            if (i === items.length - 1) setBusy(false);
          }, t),
        );
      });
    },
    [push, typing],
  );

  // Open: slide the panel in once it has been painted off to the side, greet, and put the cursor in the field.
  useEffect(() => {
    mounted.current = true;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setSlidIn(true)));
    // (React's dev double-mount must not greet twice when the greeting is instant.)
    if (!reducedMotion()) reply([say("Hi! What's your first name?")]);
    else if (!greeted.current) {
      greeted.current = true;
      reply([say("Hi! What's your first name?")]);
    }
    input.current?.focus({ preventScroll: true });
    return () => {
      mounted.current = false;
      cancelAnimationFrame(raf);
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [reply]);

  // Keep the newest message in view, and the cursor in the field after each reply.
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs]);
  useEffect(() => {
    if (!busy && (step === "askName" || step === "askChat" || step === "askMessage")) input.current?.focus({ preventScroll: true });
  }, [busy, step]);

  const send = useCallback(
    async (payload: Payload) => {
      setBusy(true);
      typing();
      let ok = false;
      try {
        const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        ok = res.ok;
      } catch {
        ok = false;
      }
      if (!mounted.current) return;
      setMsgs(withoutTyping);
      setBusy(false);
      setStep((s) => nextStep(s, ok ? "ok" : "fail"));
      reply(ok ? [say("Thanks, I'll write back soon."), { from: "them", kind: "links" }] : [say("Oops, that didn't send."), { from: "them", kind: "failed" }]);
    },
    [reply, typing],
  );

  const retry = () => {
    const payload = who.current.payload;
    if (!payload || step !== "failed") return;
    setMsgs((cur) => cur.filter((x) => x.kind !== "failed"));
    setStep((s) => nextStep(s, "retry"));
    void send(payload);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const raw = draft.trim();
    if (!raw || busy) return;
    const w = who.current;
    setDraft("");

    if (step === "askName") {
      const name = cleanName(raw);
      if (!name) {
        push({ from: "me", kind: "text", text: raw.slice(0, 40) });
        reply([say("I didn't catch that. What's your first name?")]);
        return;
      }
      w.name = name;
      push({ from: "me", kind: "text", text: name });
      writeOnSleeve(name);
      setStep((s) => nextStep(s, "name"));
      const ask: NewMsg[] = [say(`Nice to meet you, ${name}.`), say("Would you be up for a coffee chat?")];
      if (CALENDLY_URL) ask.push({ from: "them", kind: "link", text: "Book a time", href: CALENDLY_URL });
      reply(ask);
      return;
    }

    push({ from: "me", kind: "text", text: raw });

    if (step === "askChat") {
      setStep((s) => nextStep(s, "chat"));
      reply([say(CALENDLY_URL ? "Lovely. Leave your email too, so I can write back." : "Lovely. Booking isn't open yet, so leave your email and I'll write to you."), say("What's your email?")]);
      return;
    }

    if (step === "askMessage") {
      if (w.email === null) {
        if (!EMAIL_OK.test(raw)) {
          reply([say("That doesn't look like an email. Could you try again?")]);
          return;
        }
        w.email = raw;
        reply([say("Thanks. And what's on your mind?")]);
        return;
      }
      w.payload = { firstName: w.name, email: w.email, project: raw };
      setStep((s) => nextStep(s, "message"));
      void send(w.payload);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      // Handled here, so the desk's own Escape listener does not also fire.
      e.stopPropagation();
      dispatch({ type: "back" });
    }
  };

  // Placement: centred in the window (so it does not follow the desk's frame), narrower on a phone.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const narrow = vw < 700;
  const s = frame.scale;
  const w = narrow ? Math.max(260, vw - 24) : Math.round(Math.min(500, Math.max(360, vw - 160)));
  const h = Math.round(narrow ? Math.min(vh * 0.62, vh - 140) : Math.min(vh - 64, Math.max(420, 660 * Math.min(1, s * 1.2))));
  const left = Math.round((vw - w) / 2);
  const top = narrow ? Math.max(Math.round(0.2 * h) + 12, Math.round((vh - h) / 2)) : Math.round((vh - h) / 2);
  const box = { left, top, width: w, height: narrow ? Math.min(h, vh - top - 12) : h };
  const lay = chatCupLayout(box, narrow);
  const style: CSSProperties = {
    ["--chat-fs" as string]: `${Math.max(14, Math.min(16, 15 * s + 3))}px`,
    ["--cup-pad-l" as string]: `${lay.padLeft}px`,
    ["--cup-pad-t" as string]: `${lay.padTop}px`,
    ...box,
  };

  // Tell the scene where the panel is: the cup stands at its left, and the book is cut away behind it.
  const cupAt = toDesk(frame, lay.cx, lay.footY);
  const cupScale = lay.pxPerUnit / (DP_PER_UNIT * frame.scale);
  useLayoutEffect(() => {
    chatCup.panel = panelEl.current;
    chatCup.x = cupAt.x;
    chatCup.y = cupAt.y;
    chatCup.scale = cupScale;
  }, [cupAt.x, cupAt.y, cupScale]);
  useLayoutEffect(
    () => () => {
      chatCup.panel = null;
    },
    [],
  );

  const askingEmail = step === "askMessage" && who.current.email === null;
  const open = step === "askName" || step === "askChat" || step === "askMessage";
  const mail = `mailto:${MAIL_TO}?subject=${encodeURIComponent("Hello from your portfolio")}&body=${encodeURIComponent(who.current.payload?.project ?? "")}`;

  return (
    <>
      {/* The dimmed desk: a click on it closes the chat (Esc does too). It blocks the 3D objects beneath it. */}
      <div className="dchat-scrim" data-blocks-scene data-in={slidIn || undefined} data-instant={reducedMotion() || undefined} onClick={() => dispatch({ type: "back" })} />
    <div
      ref={panelEl}
      className="dchat"
      data-blocks-scene
      data-in={slidIn || undefined}
      data-instant={reducedMotion() || undefined}
      role="dialog"
      aria-label="Message Dvija"
      style={style}
      onKeyDown={onKey}
    >
      <button type="button" className="dchat-x" aria-label="Close the chat" onClick={() => dispatch({ type: "back" })}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path d="m1.5 1.5 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>

      <div ref={log} className="dchat-log" role="log" aria-live="polite" aria-relevant="additions">
        {msgs.map((m) => (
          <div key={m.id} className="dchat-b" data-from={m.from}>
            {m.kind === "text" ? m.text : null}
            {m.kind === "typing" ? (
              <span className="dchat-typing" role="status" aria-label="Typing">
                <i />
                <i />
                <i />
              </span>
            ) : null}
            {m.kind === "link" ? (
              <a href={m.href} target="_blank" rel="noreferrer">
                {m.text}
              </a>
            ) : null}
            {m.kind === "links" ? (
              <span className="dchat-links">
                {CONTACT_LINKS.filter((l) => l.href).map((l) => (
                  <a key={l.label} href={l.href!} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                ))}
              </span>
            ) : null}
            {m.kind === "failed" ? (
              <span className="dchat-acts">
                <button type="button" onClick={retry} disabled={step !== "failed"}>
                  Retry
                </button>
                <a href={mail}>Open my mail app</a>
              </span>
            ) : null}
          </div>
        ))}
      </div>

      <form className="dchat-bar" onSubmit={submit} noValidate>
        <div className="dchat-field">
          <input
            ref={input}
            aria-label={askingEmail ? "Your email" : "Your reply"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={askingEmail ? "Email" : step === "askMessage" ? "Message" : "iMessage"}
            disabled={!open}
            readOnly={busy}
            type={askingEmail ? "email" : "text"}
            inputMode={askingEmail ? "email" : "text"}
            autoComplete={step === "askName" ? "given-name" : askingEmail ? "email" : "off"}
            maxLength={step === "askName" ? 40 : askingEmail ? 120 : 2000}
            enterKeyHint="send"
          />
          <button type="submit" className="dchat-send" data-on={(open && !busy && draft.trim().length > 0) || undefined} aria-label="Send" tabIndex={open && draft.trim() ? 0 : -1}>
            <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
              <path d="M6 13V2M1.5 6.5 6 2l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </form>
    </div>
    </>
  );
}
