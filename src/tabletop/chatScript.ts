/**
 * The contact chat's rules: how a name is cleaned for the sleeve, which step follows which (three flows: hello, project idea,
 * call request), the call slot picker's maths and time-zone resolution. Pure: no React, no three.
 */
import type { CallHours } from "./content.ts";

/** The longest name that goes on the sleeve, in characters as a person counts them. */
export const NAME_MAX = 14;
/** A hard bound in UTF-16 units too, so a name made of long joined emoji cannot run on. */
const NAME_UNITS_MAX = NAME_MAX * 4;

type Segmenter = { segment(s: string): Iterable<{ segment: string }> };
const segmenter: Segmenter | null =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new (Intl as unknown as { Segmenter: new (l?: string, o?: { granularity: string }) => Segmenter }).Segmenter(undefined, { granularity: "grapheme" })
    : null;

/** Whole characters (grapheme clusters when the runtime can tell, else code points): never half a surrogate pair. */
function chars(s: string): string[] {
  return segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s);
}

/**
 * Trim, collapse runs of whitespace, drop control characters and the angle brackets, cap at NAME_MAX characters without
 * splitting a pair or a joined emoji. Null when nothing is left. The result is only ever drawn as text, never as markup.
 */
export function cleanName(raw: string): string | null {
  const flat = String(raw ?? "")
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}<>]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!flat) return null;
  let out = "";
  let n = 0;
  for (const c of chars(flat)) {
    if (n >= NAME_MAX || out.length + c.length > NAME_UNITS_MAX) break;
    out += c;
    n++;
  }
  out = out.trim();
  return out || null;
}

/**
 * Every line the chat says, in one place so the voice can be tuned without touching the panel (Dvija, 15 Dec). The proposed
 * rewrite is in docs/chat-copy.md for review; these are the lines live now. Template lines take their values as arguments.
 */
export const COPY = {
  greeting: "Hi! What brings you here?",
  askHello: "Go ahead.",
  askIdea: "What's the idea?",
  askCall: "What do you want to cover?",
  callTooShort: "A bit more detail, please.",
  askStage: "How far along is it?",
  askReason: "What's it about?",
  askRole: "Which role?",
  askZone: "Your time zone?",
  askZoneTyped: "Your time zone? A zone like Europe/London or a nearby city.",
  zoneConfirm: (zone: string) => `${zone}, that's right`,
  zoneChange: "Change",
  askZoneAgain: "Type a zone like Europe/London, or a nearby city.",
  zoneUnknown: "Didn't recognise that. Try Europe/London, or a city like Berlin.",
  askSlots: (max: number, zone: string) => `When works for you? Pick up to ${max} (in ${zone}), or type your own.`,
  askName: "Your first name?",
  nameUnclear: "Didn't catch that. First name?",
  niceToMeet: (name: string) => `Hi ${name}.`,
  askEmail: "Your email?",
  /** Said before the email question on a call (Dvija, 17 Dec): she always writes back, call or no call. */
  callEmailNote: "I'll email you about the call. I reply to everyone, so you'll hear back even if we can't find a time.",
  emailUnclear: "That email looks off. Check it?",
  askLink: "A link to you or your company? (optional)",
  skip: "Skip",
  sent: "Got it. I reply to every message, so you'll hear back.",
  sentCall: "Got it. I'll email you about the call.",
  anythingElse: "Anything else?",
  failed: "That didn't send.",
  rate: "Too many messages. Try again later.",
  blocked: "That didn't go through. Try rewording it.",
  tryAgain: "Pick one to try again",
  hint: {
    greet: "Say hello",
    message: "Message",
    name: "First name",
    email: "Email",
    link: "https://",
    zone: "Time zone or city",
    slots: "Or type times that suit you",
    pick: "Pick one, or type your own",
    role: "Role title",
  },
};

export type ChatKind = "hello" | "project" | "call";
export const KIND_LABEL: Record<ChatKind, string> = { hello: "Say hello", project: "Share a project idea", call: "Request a 15-min call" };

export const STAGES = ["Just an idea", "Designing", "Building", "Already live"] as const;
export const REASONS = ["Hiring / a role", "Freelance project", "Collaboration", "Advice / mentorship", "Feedback"] as const;
/** A call request needs at least this many characters (after trimming) saying what it is for. */
export const CALL_MESSAGE_MIN = 40;
export const MAX_SLOTS = 3;

/** greet: the first question. message: the hello text, the idea, or (for a call) what to cover. */
export type ChatStep = "greet" | "message" | "stage" | "reason" | "role" | "tz" | "tzChange" | "slots" | "name" | "email" | "link" | "sending" | "sent" | "failed";
/** again: after a send (or a send that cannot be retried), back to the greeting for another message in the same chat. */
export type ChatEvent = "pick" | "answer" | "change" | "ok" | "fail" | "retry" | "again";

/** The questions of each flow, in order. Sending follows the last one. (A call also opens with a note, then asks the reason.) */
export const FLOWS: Record<ChatKind, ChatStep[]> = {
  hello: ["message", "name", "email"],
  project: ["message", "stage", "name", "email"],
  // Times are back (Dvija, 17 Dec): what it is about, the role when it is hiring, what to cover, then which days and times suit.
  // "role" is only asked after "Hiring / a role" (the panel skips it otherwise; see needsRole).
  call: ["reason", "role", "message", "tz", "slots", "name", "email", "link"],
};

/** The hiring reason, the one that gets a follow-up asking which role. */
export const HIRING = REASONS[0];
/** Whether the call's reason asks for the role next: the hiring pill, or typed words that say so. */
export function needsRole(reason: string): boolean {
  return reason === HIRING || /\b(hir(e|ing)|role|position|job|opening)\b/i.test(reason);
}

/** The step after an event. An event that does not fit the step leaves it where it is. */
export function nextStep(step: ChatStep, ev: ChatEvent, kind: ChatKind | null = null): ChatStep {
  if (ev === "again") return step === "sent" || step === "failed" ? "greet" : step;
  if (step === "sending") return ev === "ok" ? "sent" : ev === "fail" ? "failed" : step;
  if (step === "failed") return ev === "retry" ? "sending" : step;
  if (step === "sent" || !kind) return step;
  const flow = FLOWS[kind];
  if (step === "greet") return ev === "pick" ? flow[0] : step;
  if (step === "tz" && ev === "change") return "tzChange";
  if (ev !== "answer") return step;
  const i = flow.indexOf(step === "tzChange" ? "tz" : step);
  if (i < 0) return step;
  return flow[i + 1] ?? "sending";
}

/** Typing free text at the greeting counts as "Say hello" with that text as the message. */
export const isTextStep = (step: ChatStep) => step === "greet" || step === "message" || step === "role" || step === "name" || step === "email" || step === "link" || step === "tz" || step === "tzChange";

/** Whether a call's "what would you like to cover" answer is long enough. */
export function callMessageOk(text: string): boolean {
  return text.trim().length >= CALL_MESSAGE_MIN;
}

/** A link or company name as typed: control characters and angle brackets dropped, capped in length. */
export function cleanLink(raw: string): string {
  return String(raw ?? "").replace(/[\p{Cc}<>]/gu, "").trim().slice(0, 200);
}

export type ContactPayload = {
  kind: ChatKind;
  firstName: string;
  email: string;
  project: string;
  stage?: string;
  reason?: string;
  /** The role, when the call is about hiring. */
  role?: string;
  timeZone?: string;
  slots?: string[];
  /** Their own words for when suits, when they typed instead of (or as well as) tapping times. */
  when?: string;
  link?: string;
  website: string;
};

// ---- Time zones ----

const CITY_ZONES: Record<string, string> = {
  london: "Europe/London",
  "new york": "America/New_York",
  "san francisco": "America/Los_Angeles",
  "los angeles": "America/Los_Angeles",
  berlin: "Europe/Berlin",
  paris: "Europe/Paris",
  toronto: "America/Toronto",
  singapore: "Asia/Singapore",
  sydney: "Australia/Sydney",
  tokyo: "Asia/Tokyo",
  dubai: "Asia/Dubai",
  mumbai: "Asia/Kolkata",
  bangalore: "Asia/Kolkata",
  delhi: "Asia/Kolkata",
};

function validZone(tz: string): string | null {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

/** The browser's own time zone, or null when it cannot say. */
export function detectZone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz ? validZone(tz) : null;
  } catch {
    return null;
  }
}

/** An IANA zone from what the visitor typed (a zone name or one of a few cities), or null when it is neither. */
export function resolveZone(raw: string): string | null {
  const t = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!t || t.length > 64) return null;
  const city = CITY_ZONES[t.toLowerCase()];
  if (city) return city;
  if (!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(t)) return null;
  return validZone(t);
}

// ---- Call slots ----

type Parts = { y: number; mo: number; d: number; h: number; mi: number; s: number };
function partsIn(ts: number, tz: string): Parts {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ts))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return { y: o.year, mo: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
}
/** Milliseconds the zone is ahead of UTC at that instant. */
function offsetAt(ts: number, tz: string): number {
  const p = partsIn(ts, tz);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ts / 1000) * 1000;
}
/** The UTC instant at which the wall clock in `tz` reads this date and time. */
function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ts = guess - offsetAt(guess, tz);
  ts = guess - offsetAt(ts, tz);
  return ts;
}
const hm = (t: string): [number, number] => {
  const [h, m] = t.split(":").map(Number);
  return [h || 0, m || 0];
};

export type CallSlot = { iso: string; label: string };
export type CallDay = { key: string; label: string; slots: CallSlot[] };

export const CALL_MINUTES = 15;
export const SLOT_STEP_MINUTES = 30;

/**
 * The next 10 working days (in Dvija's zone, starting `leadDays` after today there) turned into 30-minute start times, shown in
 * the visitor's zone and grouped by the day they fall on for the visitor. Each slot is a 15-minute call, so in each window the
 * last start is the last half hour that still ends by the window's end. `iso` is the UTC instant; `label` is the clock time in the visitor's zone.
 */
export function callSlots(now: Date, hours: CallHours, visitorTz: string): CallDay[] {
  const tz = validZone(visitorTz) ?? hours.timeZone;
  const windows = hours.windows.map(([a, b]) => {
    const [sh, sm] = hm(a);
    const [eh, em] = hm(b);
    return [sh * 60 + sm, eh * 60 + em] as const;
  });
  const timeFmt = new Intl.DateTimeFormat("en", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  const dayFmt = new Intl.DateTimeFormat("en", { timeZone: tz, weekday: "short", month: "short", day: "numeric" });
  const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });

  const today = partsIn(now.getTime(), hours.timeZone);
  let cal = Date.UTC(today.y, today.mo - 1, today.d) + hours.leadDays * 86400000;
  const out = new Map<string, CallDay>();
  let days = 0;
  for (let guard = 0; days < 10 && guard < 60; guard++, cal += 86400000) {
    const c = new Date(cal);
    if (!hours.days.includes(c.getUTCDay())) continue;
    days++;
    for (const [first, lastEnd] of windows)
    for (let m = first; m + CALL_MINUTES <= lastEnd; m += SLOT_STEP_MINUTES) {
      const ts = zonedToUtc(c.getUTCFullYear(), c.getUTCMonth() + 1, c.getUTCDate(), Math.floor(m / 60), m % 60, hours.timeZone);
      if (ts <= now.getTime()) continue;
      const d = new Date(ts);
      const key = keyFmt.format(d);
      let day = out.get(key);
      if (!day) out.set(key, (day = { key, label: dayFmt.format(d), slots: [] }));
      day.slots.push({ iso: d.toISOString(), label: timeFmt.format(d) });
    }
  }
  return [...out.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** One slot as "Tue, Mar 3, 4:30 PM" in a zone (for the picked-slots message in the chat). */
export function formatSlot(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
