import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import gsap from "gsap";
import { CALL_HOURS, CONTACT_LINKS, MAIL_TO } from "../content.ts";
import {
  MAX_SLOTS,
  REASONS,
  needsRole,
  STAGES,
  KIND_LABEL,
  callMessageOk,
  COPY,
  callSlots,
  cleanLink,
  cleanName,
  detectZone,
  formatSlot,
  isTextStep,
  nextStep,
  resolveZone,
  type ChatEvent,
  type ChatKind,
  type ChatStep,
  type ContactPayload,
} from "../chatScript.ts";
import { DP_PER_UNIT, toDesk } from "../deskSpace.ts";
import { penReady, warmPen } from "../pen/pen";
import { chatCup, chatCupLayout, cupRef, sleeveInk } from "../scene/cupState";
import type { ViewProps } from "../views.ts";
import CoffeeSwirl from "./coffeeSwirl/CoffeeSwirl";
import "./chatPanel.css";

/**
 * The coffee chat (iMessage look), the contact panel. It does not ask for a name first: it asks what brings the visitor here and
 * offers three paths: say hello, share a project idea, or request a 15-minute call (a screened request, not a booking: Dvija
 * approves or declines it from an email). Everything goes to /api/contact. All visitor text is rendered as text nodes, never as
 * markup. The panel is a clipped card (swirl art on the left, the chat on the right) centred over the desk; a click on the clear
 * scrim or Esc closes it. While it is open the cup, lid on, stands up over the swirl's right edge, with the visitor's first name
 * on its sleeve. The step machine and the slot maths are chatScript's.
 */

type Msg =
  | { id: number; from: "me" | "them"; kind: "text"; text: string }
  | { id: number; from: "them"; kind: "typing" }
  | { id: number; from: "them"; kind: "link"; text: string; href: string }
  | { id: number; from: "them"; kind: "links" }
  | { id: number; from: "them"; kind: "failed" }
  | { id: number; from: "them"; kind: "chips"; text: string; group: ChipGroup; opts: string[]; picked?: string }
  | { id: number; from: "them"; kind: "slots"; text: string };
type ChipGroup = "kind" | "stage" | "reason" | "tz" | "link";
/** The step a chip group belongs to (its chips only work while the chat is on that step). */
const GROUP_STEP: Record<ChipGroup, ChatStep> = { kind: "greet", stage: "stage", reason: "reason", tz: "tz", link: "link" };
type NewMsg = Msg extends infer M ? (M extends { id: number } ? Omit<M, "id"> : never) : never;

/** Design size of the Figma frame the panel is scaled from. */
const DESIGN_W = 1148;
const DESIGN_H = 825;
const KINDS: ChatKind[] = ["hello", "project", "call"];
/** The emoji beside each way in, from Figma 228:45135. */
const START_EMOJI: Record<string, string> = { [KIND_LABEL.hello]: "👋🏻", [KIND_LABEL.project]: "📂", [KIND_LABEL.call]: "☎️" };
type Data = { kind: ChatKind | null; message: string; stage: string; reason: string; role: string; tz: string; slots: string[]; name: string; email: string; link: string; when: string };
const blank = (): Data => ({ kind: null, message: "", stage: "", reason: "", role: "", tz: "", slots: [], name: "", email: "", link: "", when: "" });

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const say = (t: string): NewMsg => ({ from: "them", kind: "text", text: t });
/** Every question takes typed words too: the pills are shortcuts, not the only way to answer. */
const canType = (st: ChatStep) => isTextStep(st) || st === "stage" || st === "reason" || st === "slots";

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
let writing = 0;
function writeOnSleeve(name: string) {
  const token = ++writing;
  gsap.killTweensOf(sleeveInk, "p");
  if (reducedMotion()) {
    sleeveInk.name = name;
    sleeveInk.p = 1;
    return;
  }
  sleeveInk.p = 0;
  const go = () => {
    if (token !== writing) return; // a newer name, or the panel closed, while the pen was working
    sleeveInk.name = name;
    gsap.to(sleeveInk, { p: 1, duration: 0.9 + Array.from(name).length * 0.3, ease: (x: number) => 0.3 * x + 0.7 * x * x });
  };
  // The pen's strokes first (resolves either way within the pen's timeout), then the font in case the name falls back to it.
  const load = Promise.all([penReady(name), document.fonts?.load('700 64px "Caveat"')?.catch(() => null)]);
  load.then(go, go);
}

export default function ChatPanel({ dispatch, frame }: ViewProps) {
  useCupMotion();

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [step, setStepState] = useState<ChatStep>("greet");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [slidIn, setSlidIn] = useState(() => reducedMotion());
  const [tz, setTz] = useState("");
  const [dayKey, setDayKey] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const id = useRef(0);
  const timers = useRef<number[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const honey = useRef<HTMLInputElement>(null);
  const panelEl = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const greeted = useRef(false);
  const stepRef = useRef<ChatStep>("greet");
  const data = useRef<Data>(blank());
  const lastPayload = useRef<ContactPayload | null>(null);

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

  /** Moves the step machine on an event (kept in a ref too, so handlers read the new step at once). */
  const go = useCallback((ev: ChatEvent) => {
    const next = nextStep(stepRef.current, ev, data.current.kind);
    stepRef.current = next;
    setStepState(next);
    return next;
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

  /** What Dvija says on entering a step. */
  const ask = (to: ChatStep): NewMsg[] => {
    const d = data.current;
    switch (to) {
      case "message":
        return [say(d.kind === "project" ? COPY.askIdea : d.kind === "call" ? COPY.askCall : COPY.askHello)];
      case "stage":
        return [{ from: "them", kind: "chips", text: COPY.askStage, group: "stage", opts: [...STAGES] }];
      case "reason":
        return [{ from: "them", kind: "chips", text: COPY.askReason, group: "reason", opts: [...REASONS] }];
      case "role":
        return [say(COPY.askRole)];
      case "tz": {
        const z = detectZone();
        if (!z) return [say(COPY.askZoneTyped)];
        return [{ from: "them", kind: "chips", text: COPY.askZone, group: "tz", opts: [COPY.zoneConfirm(z), COPY.zoneChange] }];
      }
      case "tzChange":
        return [say(COPY.askZoneAgain)];
      case "slots":
        return [{ from: "them", kind: "slots", text: COPY.askSlots(MAX_SLOTS, d.tz) }];
      case "name":
        return [say(COPY.askName)];
      case "email":
        return d.kind === "call" ? [say(COPY.callEmailNote), say(COPY.askEmail)] : [say(COPY.askEmail)];
      case "link":
        return [{ from: "them", kind: "chips", text: COPY.askLink, group: "link", opts: [COPY.skip] }];
      default:
        return [];
    }
  };

  // Open: slide the panel in once it has been painted off to the side, greet, and put the cursor in the field.
  useEffect(() => {
    mounted.current = true;
    warmPen();
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setSlidIn(true)));
    const hi: NewMsg = { from: "them", kind: "chips", text: COPY.greeting, group: "kind", opts: KINDS.map((k) => KIND_LABEL[k]) };
    // (React's dev double-mount must not greet twice when the greeting is instant.)
    if (!reducedMotion()) reply([hi]);
    else if (!greeted.current) {
      greeted.current = true;
      reply([hi]);
    }
    input.current?.focus({ preventScroll: true });
    return () => {
      mounted.current = false;
      writing++; // a name still waiting on the pen must not appear after the panel closes
      cancelAnimationFrame(raf);
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [reply]);

  // Keep the newest message in view, and the cursor in the field after each reply.
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, dayKey, picked]);
  useEffect(() => {
    if (!busy && canType(step)) input.current?.focus({ preventScroll: true });
  }, [busy, step]);

  const days = useMemo(() => (step === "slots" && tz ? callSlots(new Date(), CALL_HOURS, tz) : []), [step, tz]);
  const shownDay = days.find((x) => x.key === dayKey) ?? days[0];

  const send = useCallback(
    async (payload: ContactPayload) => {
      setBusy(true);
      typing();
      let ok = false;
      let code = "";
      try {
        const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        ok = res.ok;
        if (!ok) code = String(((await res.json().catch(() => ({}))) as { code?: unknown }).code ?? "");
      } catch {
        ok = false;
      }
      if (!mounted.current) return;
      setMsgs(withoutTyping);
      setBusy(false);
      go(ok ? "ok" : "fail");
      // After a send they can ask something else in the same chat, without giving their name and email again (Dvija, 15 Dec).
      const more = (text: string): NewMsg => ({ from: "them", kind: "chips", text, group: "kind", opts: KINDS.map((k) => KIND_LABEL[k]) });
      if (ok) {
        go("again");
        reply([say(payload.kind === "call" ? COPY.sentCall : COPY.sent), { from: "them", kind: "links" }, more(COPY.anythingElse)]);
      } else if (code === "rate") {
        reply([say(COPY.rate)]);
      } else if (code === "blocked") {
        go("again");
        reply([say(COPY.blocked), more(COPY.tryAgain)]);
      } else reply([say(COPY.failed), { from: "them", kind: "failed" }]);
    },
    [reply, typing, go],
  );

  const buildPayload = (): ContactPayload => {
    const d = data.current;
    const kind = d.kind ?? "hello";
    const p: ContactPayload = { kind, firstName: d.name, email: d.email, project: d.message, website: honey.current?.value ?? "" };
    if (kind === "project") p.stage = d.stage;
    if (kind === "call") {
      p.reason = d.reason;
      if (d.role) p.role = d.role;
      // The zone they confirmed (or the browser's, if they skipped past it), so the email says where they are.
      p.timeZone = d.tz || detectZone() || "";
      p.slots = d.slots;
      if (d.when) p.when = d.when;
      if (d.link) p.link = d.link;
    }
    return p;
  };

  /** Answer given: on to the next question, or send when the last one is done. A second message skips the name and email. */
  const advance = () => {
    const d = data.current;
    let next = go("answer");
    // The role is only asked when the call is about hiring.
    while ((next === "name" && d.name) || (next === "email" && d.email) || (next === "role" && !needsRole(d.reason))) next = go("answer");
    if (next === "sending") {
      const payload = buildPayload();
      lastPayload.current = payload;
      void send(payload);
    } else reply(ask(next));
  };

  const retry = () => {
    const payload = lastPayload.current;
    if (!payload || stepRef.current !== "failed") return;
    setMsgs((cur) => cur.filter((x) => x.kind !== "failed"));
    go("retry");
    void send({ ...payload, website: honey.current?.value ?? "" });
  };

  /** A new message in the same chat: its answers start empty, the name and email carry over. */
  const freshTopic = () => {
    const { name, email } = data.current;
    data.current = { ...blank(), name, email };
    setPicked([]);
  };

  const pickKind = (k: ChatKind) => {
    freshTopic();
    data.current.kind = k;
    go("pick");
    reply(ask(k === "call" ? "reason" : "message"));
  };

  const chip = (m: Extract<Msg, { kind: "chips" }>, value: string) => {
    if (busy || stepRef.current !== GROUP_STEP[m.group] || m.picked) return;
    setMsgs((cur) => cur.map((x) => (x.id === m.id && x.kind === "chips" ? { ...x, picked: value } : x)));
    const d = data.current;
    if (m.group === "tz" && value === COPY.zoneChange) {
      push({ from: "me", kind: "text", text: COPY.zoneChange });
      reply(ask(go("change")));
      return;
    }
    if (m.group === "tz") {
      d.tz = detectZone() ?? "";
      push({ from: "me", kind: "text", text: value });
      setTz(d.tz);
      advance();
      return;
    }
    push({ from: "me", kind: "text", text: value });
    if (m.group === "kind") {
      const k = KINDS.find((x) => KIND_LABEL[x] === value);
      if (k) pickKind(k);
      return;
    }
    if (m.group === "stage") d.stage = value;
    if (m.group === "reason") d.reason = value;
    if (m.group === "link") d.link = "";
    advance();
  };

  const toggleSlot = (iso: string) => setPicked((cur) => (cur.includes(iso) ? cur.filter((x) => x !== iso) : cur.length >= MAX_SLOTS ? cur : [...cur, iso]));

  const doneSlots = () => {
    if (!picked.length || busy || stepRef.current !== "slots") return;
    const sorted = [...picked].sort();
    data.current.slots = sorted;
    setMsgs((cur) => cur.filter((x) => x.kind !== "slots"));
    push({ from: "me", kind: "text", text: sorted.map((s) => formatSlot(s, data.current.tz)).join("\n") });
    setPicked([]);
    advance();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const raw = draft.trim();
    const at = stepRef.current;
    if (!raw || busy || !canType(at)) return;
    setDraft("");
    if (at === "greet") freshTopic();
    const d = data.current;

    if (at === "greet") {
      // Free text at the greeting counts as "Say hello" with that text as the message.
      push({ from: "me", kind: "text", text: raw });
      d.kind = "hello";
      go("pick");
      d.message = raw;
      setMsgs((cur) => cur.map((x) => (x.kind === "chips" && x.group === "kind" ? { ...x, picked: KIND_LABEL.hello } : x)));
      advance();
      return;
    }

    if (at === "name") {
      const name = cleanName(raw);
      if (!name) {
        push({ from: "me", kind: "text", text: raw.slice(0, 40) });
        reply([say(COPY.nameUnclear)]);
        return;
      }
      d.name = name;
      push({ from: "me", kind: "text", text: name });
      writeOnSleeve(name);
      // The next question follows the greeting line.
      reply([say(COPY.niceToMeet(name)), ...ask(go("answer"))]);
      return;
    }

    push({ from: "me", kind: "text", text: raw });

    // A typed answer instead of a pill (Dvija, 14 Dec: "what if they want to type?").
    if (at === "stage" || at === "reason") {
      if (at === "stage") d.stage = raw.slice(0, 60);
      else d.reason = raw.slice(0, 60);
      setMsgs((cur) => cur.map((x) => (x.kind === "chips" && GROUP_STEP[x.group] === at ? { ...x, picked: raw } : x)));
      advance();
      return;
    }
    if (at === "slots") {
      // Their own words for when suits; any times they had also tapped go along with it.
      d.when = raw.slice(0, 200);
      d.slots = [...picked].sort();
      setPicked([]);
      setMsgs((cur) => cur.filter((x) => x.kind !== "slots"));
      advance();
      return;
    }

    if (at === "role") {
      d.role = raw.slice(0, 80);
      advance();
      return;
    }

    if (at === "message") {
      if (d.kind === "call" && !callMessageOk(raw)) {
        reply([say(COPY.callTooShort)]);
        return;
      }
      d.message = raw;
      advance();
      return;
    }

    if (at === "tz" || at === "tzChange") {
      const z = resolveZone(raw);
      if (!z) {
        reply([say(COPY.zoneUnknown)]);
        return;
      }
      d.tz = z;
      setTz(z);
      advance();
      return;
    }

    if (at === "email") {
      if (!EMAIL_OK.test(raw) || raw.length > 120) {
        reply([say(COPY.emailUnclear)]);
        return;
      }
      d.email = raw;
      advance();
      return;
    }

    if (at === "link") {
      d.link = cleanLink(raw);
      advance();
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      // Handled here, so the desk's own Escape listener does not also fire.
      e.stopPropagation();
      dispatch({ type: "back" });
    }
  };

  // Placement: the Figma frame (1148x825) scaled down to fit the window with a 32px margin, centred; a phone gets a tall card.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const narrow = vw < 700;
  let box: { left: number; top: number; width: number; height: number };
  if (narrow) {
    const w = Math.max(260, vw - 24);
    const h = Math.round(Math.min(vh * 0.62, vh - 140));
    const top = Math.max(Math.round(0.2 * h) + 12, Math.round((vh - h) / 2));
    box = { left: Math.round((vw - w) / 2), top, width: w, height: Math.min(h, vh - top - 12) };
  } else {
    const k = Math.max(0.2, Math.min(1, (vw - 64) / DESIGN_W, (vh - 64) / DESIGN_H));
    const w = Math.round(DESIGN_W * k);
    const h = Math.round(DESIGN_H * k);
    box = { left: Math.round((vw - w) / 2), top: Math.round((vh - h) / 2), width: w, height: h };
  }
  const unit = narrow ? Math.max(0.6, box.height / DESIGN_H) : box.height / DESIGN_H;
  const lay = chatCupLayout(box, narrow);
  const style: CSSProperties = {
    ["--chat-fs" as string]: `${narrow ? 15 : Math.max(13, Math.min(17, 17 * unit))}px`,
    ["--u" as string]: `${unit}px`,
    ...box,
  };

  // Tell the scene where the panel is: the cup stands over the swirl's right edge, and the book is cut away behind the panel.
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

  const open = canType(step);
  const placeholder =
    step === "email" ? COPY.hint.email : step === "name" ? COPY.hint.name : step === "link" ? COPY.hint.link : step === "tzChange" || step === "tz" ? COPY.hint.zone : step === "greet" ? COPY.hint.greet : step === "slots" ? COPY.hint.slots : step === "stage" || step === "reason" ? COPY.hint.pick : step === "role" ? COPY.hint.role : COPY.hint.message;

  // The answers for the current question, as one row of small pills just above the input (Figma 229:45232), not inside the bubble.
  const active = busy ? undefined : [...msgs].reverse().find((x): x is Extract<Msg, { kind: "chips" }> => x.kind === "chips" && !x.picked && GROUP_STEP[x.group] === step);
  const tray = active ? (
    <div className="dchat-tray" role="group" aria-label={active.text}>
      {active.opts.map((o) => (
        <button key={o} type="button" className="dchat-pill" onClick={() => chip(active, o)}>
          {START_EMOJI[o] ? <span aria-hidden="true">{START_EMOJI[o]}</span> : null}
          {o}
        </button>
      ))}
    </div>
  ) : step === "slots" && !busy && msgs.some((x) => x.kind === "slots") ? (
    <div className="dchat-tray dchat-tray--slots">
      <div className="dchat-tray-row" role="group" aria-label="Day">
        {days.map((x) => (
          <button key={x.key} type="button" className="dchat-pill" data-on={shownDay?.key === x.key || undefined} aria-pressed={shownDay?.key === x.key} onClick={() => setDayKey(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="dchat-tray-row" role="group" aria-label="Times">
        {(shownDay?.slots ?? []).map((sl) => {
          const on = picked.includes(sl.iso);
          return (
            <button key={sl.iso} type="button" className="dchat-pill" data-on={on || undefined} aria-pressed={on} disabled={!on && picked.length >= MAX_SLOTS} onClick={() => toggleSlot(sl.iso)}>
              {sl.label}
            </button>
          );
        })}
      </div>
      <div className="dchat-tray-row">
        <button type="button" className="dchat-pill dchat-pill--go" disabled={!picked.length} onClick={doneSlots}>
          Done
        </button>
        <span className="dchat-count">
          {picked.length} of {MAX_SLOTS} picked
        </span>
      </div>
    </div>
  ) : null;
  const mail = `mailto:${MAIL_TO}?subject=${encodeURIComponent("Hello from your portfolio")}&body=${encodeURIComponent(data.current.message)}`;

  return (
    <>
      {/* The clear scrim over the desk: a click on it closes the chat (Esc does too). It blocks the 3D objects beneath it. */}
      <div className="dchat-scrim" data-blocks-scene data-in={slidIn || undefined} data-instant={reducedMotion() || undefined} onClick={() => dispatch({ type: "back" })} />
      <div
        ref={panelEl}
        className="dchat"
        data-blocks-scene
        data-in={slidIn || undefined}
        data-instant={reducedMotion() || undefined}
        data-narrow={narrow || undefined}
        role="dialog"
        aria-label="Message Dvija"
        style={style}
        onKeyDown={onKey}
      >
        <div className="dchat-swirl">
          <CoffeeSwirl />
        </div>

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
              {m.kind === "chips" || m.kind === "slots" ? m.text : null}
            </div>
          ))}
          {tray}
        </div>

        <form className="dchat-bar" onSubmit={submit} noValidate>
          <div className="dchat-field">
            <input
              ref={input}
              aria-label={step === "email" ? "Your email" : "Your reply"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={placeholder}
              disabled={!open}
              readOnly={busy}
              type={step === "email" ? "email" : "text"}
              inputMode={step === "email" ? "email" : "text"}
              autoComplete={step === "name" ? "given-name" : step === "email" ? "email" : "off"}
              maxLength={step === "name" ? 40 : step === "email" ? 120 : step === "stage" || step === "reason" ? 60 : step === "role" ? 80 : step === "link" || step === "slots" ? 200 : 2000}
              enterKeyHint="send"
            />
            <button type="submit" className="dchat-send" data-on={(open && !busy && draft.trim().length > 0) || undefined} aria-label="Send" tabIndex={open && draft.trim() ? 0 : -1}>
              <svg width="12" height="14" viewBox="0 0 12 14" fill="none" aria-hidden="true">
                <path d="M6 13V2M1.5 6.5 6 2l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          {/* The honeypot: people never see or reach it; a bot that fills every field gives itself away. */}
          <input ref={honey} className="dchat-hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue="" />
        </form>
      </div>
    </>
  );
}
