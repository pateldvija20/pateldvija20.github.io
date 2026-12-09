/** The contact chat's rules: how a name is cleaned for the sleeve, and which step follows which. Pure: no React, no three. */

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

export type ChatStep = "askName" | "askChat" | "askMessage" | "sending" | "sent" | "failed";
export type ChatEvent = "name" | "chat" | "message" | "ok" | "fail" | "retry";

const NEXT: Record<ChatStep, Partial<Record<ChatEvent, ChatStep>>> = {
  askName: { name: "askChat" },
  askChat: { chat: "askMessage" },
  askMessage: { message: "sending" },
  sending: { ok: "sent", fail: "failed" },
  sent: {},
  failed: { retry: "sending" },
};

/** The step after an event; an event that does not fit the step leaves it where it is. */
export function nextStep(step: ChatStep, ev: ChatEvent): ChatStep {
  return NEXT[step][ev] ?? step;
}
