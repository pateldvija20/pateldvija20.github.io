/**
 * Contact submit endpoint for the coffee chat (src/tabletop/views/ChatPanel.tsx), which sends one of three kinds:
 * "hello", "project" (a project idea) or "call" (a screened 15-minute call request; the email carries signed Review & approve
 * and Decline links to /api/call-decision). A Vercel Edge Function — no extra runtime,
 * no SDK dependency — that relays the submission to Resend's REST API.
 *
 * Every email's subject is tagged "[Portfolio Reachout]" so a one-time
 * Gmail filter (Settings → Filters and Blocked Addresses → Create filter →
 * Subject contains "[Portfolio Reachout]" → Apply label "portfolio
 * reachout") files every entry under that label automatically.
 *
 * Required environment variables (set in the Vercel project, not committed):
 *   RESEND_API_KEY    - from resend.com
 *   CONTACT_TO_EMAIL  - where entries are delivered (defaults to
 *                        pateldvija20@gmail.com)
 *   CALL_DECISION_SECRET - signs the approve/decline links of call requests (hello and project work without it).
 *   CONTACT_FROM_EMAIL - the Resend-verified sender address. Resend's
 *                        shared onboarding@resend.dev works before you've
 *                        verified your own domain, but for delivery to a
 *                        personal Gmail account you'll want a domain you
 *                        own verified in Resend.
 *
 * Also (all optional; each is skipped when unset, see docs/contact-backend.md):
 *   UPSTASH_REDIS_REST_URL / _TOKEN       - limits how often one visitor can send
 *   ANTHROPIC_API_KEY                     - screens each message for spam and abuse first
 *
 * See .env.example for the full list.
 */

import { signCallToken } from "./_lib/callToken";
import { escapeHtml, OWNER_TZ, oneLine, slotText, validZone } from "./_lib/callFormat";
import { moderate } from "./_lib/moderate";
import { clientIp, hashed, overLimit } from "./_lib/rateLimit";

export const config = { runtime: "edge" };

const TO_EMAIL = "pateldvija20@gmail.com";
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KIND_TITLE = { hello: "Hello", project: "Project idea", call: "Call request" } as const;
type Kind = keyof typeof KIND_TITLE;

const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const fail = (error: string, status = 400, code?: string) => json(status, code ? { error, code } : { error });
/** Sends per visitor (by IP and by email) before the chat asks them to wait: a few an hour, a handful more a day. */
const PER_HOUR = 6;
const PER_DAY = 20;

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return fail("Method not allowed", 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON");
  }
  if (!body || typeof body !== "object") return fail("Invalid JSON");

  // The honeypot: a real visitor never sees this field. Pretend it worked.
  if (String(body.website ?? "").trim()) return json(200, { ok: true });

  const kind = (body.kind === undefined || body.kind === "" ? "hello" : body.kind) as Kind;
  if (!(kind in KIND_TITLE)) return fail("Unknown kind");

  const firstName = oneLine(body.firstName, 60);
  const lastName = oneLine(body.lastName, 60);
  const email = oneLine(body.email, 120);
  const project = String(body.project ?? "").replace(/\r\n/g, "\n").trim().slice(0, 4000);
  const timeline = oneLine(body.timeline, 200);
  const source = oneLine(body.source, 200);
  const link = oneLine(body.link, 200);
  // Stage and reason can be a pill's label or the visitor's own words, so they are length-capped text, not a fixed list.
  const stage = oneLine(body.stage, 60);
  const reason = oneLine(body.reason, 60);
  const role = oneLine(body.role, 80);
  const when = oneLine(body.when, 200);
  const timeZone = oneLine(body.timeZone, 64);

  if (!firstName || !email || !project) return fail("Missing required fields");
  if (!EMAIL_OK.test(email)) return fail("Invalid email");

  let slots: string[] = [];
  if (kind === "call") {
    if (!reason) return fail("Missing reason");
    if (project.length < 40) return fail("Message too short");
    // The chat asks for a time zone and up to three times again (17 Dec), but both stay optional: a visitor may type their own
    // words for when suits instead, or skip past.
    if (timeZone && !validZone(timeZone)) return fail("Invalid time zone");
    const raw = Array.isArray(body.slots) ? body.slots : [];
    if (raw.length > 3) return fail("Pick one to three times");
    const now = Date.now();
    for (const v of raw) {
      const t = typeof v === "string" ? Date.parse(v) : NaN;
      if (!Number.isFinite(t) || t <= now) return fail("Invalid time");
      slots.push(new Date(t).toISOString());
    }
    slots = [...new Set(slots)];
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return fail("Contact form is not configured yet", 500);
  const secret = process.env.CALL_DECISION_SECRET;
  if (kind === "call" && !secret) return fail("Call requests are not configured yet", 500);

  // One visitor cannot flood the inbox: counted by a hash of their IP and of their email.
  const [ip, who] = await Promise.all([hashed(clientIp(req)), hashed(email)]);
  const limited = await Promise.all([
    overLimit(`chat:h:ip:${ip}`, PER_HOUR, 3600),
    overLimit(`chat:h:em:${who}`, PER_HOUR, 3600),
    overLimit(`chat:d:ip:${ip}`, PER_DAY, 86400),
  ]);
  if (limited.some(Boolean)) return fail("Too many messages", 429, "rate");

  // Screened before it reaches Dvija. Spam is dropped while looking sent (like the honeypot); abuse is turned back.
  const screen = await moderate([firstName, project, stage, reason, role, when, link].filter(Boolean).join("\n"));
  if (screen.verdict === "spam") {
    console.warn("Dropped as spam:", screen.reason);
    return json(200, { ok: true });
  }
  if (screen.verdict === "abuse") return fail("Message not accepted", 422, "blocked");

  const toEmail = process.env.CONTACT_TO_EMAIL || TO_EMAIL;
  const fromEmail = process.env.CONTACT_FROM_EMAIL || "Portfolio Reachout <onboarding@resend.dev>";
  const fullName = `${firstName} ${lastName}`.trim();

  const fields: (readonly [string, string])[] = [
    ["Name", fullName],
    ["Email", email],
    [kind === "hello" ? "Message" : kind === "project" ? "The idea" : "What they'd like to cover", project],
  ];
  if (screen.verdict === "unchecked") fields.push(["Screening", `Not screened (${screen.reason})`]);
  if (kind === "project") fields.push(["Stage", stage || "-"]);
  if (kind === "hello" || kind === "project") {
    if (timeline) fields.push(["Preferred timeline", timeline]);
    if (source) fields.push(["Found via", source]);
  }
  if (kind === "call") {
    fields.push(["Reason", reason]);
    if (role) fields.push(["Role", role]);
    fields.push(["Their time zone", timeZone || "Unknown"]);
    if (when) fields.push(["When suits them (their words)", when]);
    fields.push(["Link", link || "-"]);
  }

  const rows = fields
    .map(([label, value]) => `<tr><td valign="top"><strong>${escapeHtml(label)}</strong></td><td>${escapeHtml(value).replace(/\n/g, "<br/>")}</td></tr>`)
    .join("");

  let extra = "";
  if (kind === "call") {
    const origin = new URL(req.url).origin;
    const token = await signCallToken({ n: firstName, e: email, tz: timeZone, slots, r: reason, ...(when ? { w: when } : {}) }, secret as string);
    const href = (d: "approve" | "decline") => `${origin}/api/call-decision?t=${encodeURIComponent(token)}&d=${d}`;
    const items = slots
      .map((s) => `<li>${escapeHtml(slotText(s, OWNER_TZ))}<br/><span style="color:#666">${escapeHtml(slotText(s, timeZone))}</span></li>`)
      .join("");
    const btn = (h: string, label: string, bg: string, fg: string) =>
      `<a href="${escapeHtml(h)}" style="display:inline-block;margin:0 10px 10px 0;padding:14px 26px;border-radius:999px;background:${bg};color:${fg};font:600 17px -apple-system,Helvetica,Arial,sans-serif;text-decoration:none">${escapeHtml(label)}</a>`;
    extra = `
      ${items ? `<h3>Times they picked</h3><p style="margin:0 0 6px;color:#666">Your time, then theirs</p><ul>${items}</ul>` : ""}
      ${when ? `<h3>When suits them</h3><p>${escapeHtml(when)}</p>` : ""}
      <p style="margin:22px 0 8px">Approving only emails them that you'd like to chat. It doesn't schedule anything.</p>
      <p>${btn(href("approve"), "Review & approve", "#C9824A", "#151518")}${btn(href("decline"), "Decline", "#E9E4DC", "#151518")}</p>`;
  }

  const html = `
    <h2>New portfolio reachout: ${escapeHtml(KIND_TITLE[kind])}</h2>
    <table cellpadding="6" cellspacing="0">${rows}</table>${extra}
  `;

  // Email only for now (Dvija, 15 Dec: no Telegram or WhatsApp alerts).
  const sendEmail = async () => {
    if (!apiKey) return false;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject: `[Portfolio Reachout] ${KIND_TITLE[kind]}: ${fullName}`,
        html,
      }),
    });
    if (!res.ok) console.error("Resend send failed:", await res.text());
    return res.ok;
  };
  const mailed = await sendEmail().catch(() => false);
  if (!mailed) return fail("Failed to send", 502);
  return json(200, { ok: true });
}
