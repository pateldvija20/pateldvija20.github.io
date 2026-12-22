/**
 * Approve or decline a call request (the links in the "Call request" email from api/contact.ts).
 *
 * GET shows a summary and one button; it never sends anything, because mail scanners prefetch links. The button POSTs back here
 * with the same token, which is verified again before the visitor gets an email through Resend (reply-to: Dvija). Approving does
 * not schedule anything: it only tells them Dvija would like to chat and will send an invite herself.
 * Needs CALL_DECISION_SECRET, RESEND_API_KEY (and optionally CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL).
 */
import { verifyCallToken, type CallTokenData } from "./_lib/callToken";
import { escapeHtml, OWNER_EMAIL, OWNER_TZ, slotText } from "./_lib/callFormat";

export const config = { runtime: "edge" };

const CSS = `
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#151518;color:#F3E9DC;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Helvetica,Arial,sans-serif}
  main{width:100%;max-width:520px}
  h1{font-size:24px;margin:0 0 6px}
  p{margin:0 0 14px}
  .dim{color:#B8AB9B}
  ul{margin:0 0 20px;padding-left:20px}
  li{margin-bottom:8px}
  .box{padding:16px 18px;border:1px solid #3A3A40;border-radius:14px;background:#1D1D21;margin-bottom:20px;overflow-wrap:anywhere}
  button{font:inherit;font-weight:600;padding:14px 26px;border:0;border-radius:999px;background:#C9824A;color:#151518;cursor:pointer}
  button:focus-visible{outline:2px solid #F3E9DC;outline-offset:3px}
`;

const page = (status: number, title: string, inner: string) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title><style>${CSS}</style></head><body><main>${inner}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

const bad = () => page(400, "Link not valid", `<h1>This link isn't valid</h1><p class="dim">It may have expired (links last 21 days) or been changed. Ask the visitor to send a new request, or reply to them by email.</p>`);

async function load(token: string, d: string): Promise<{ data: CallTokenData; decision: "approve" | "decline" } | null> {
  const secret = process.env.CALL_DECISION_SECRET;
  if (!secret || (d !== "approve" && d !== "decline")) return null;
  const data = await verifyCallToken(token, secret);
  return data ? { data, decision: d } : null;
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "GET") {
    const u = new URL(req.url);
    const t = u.searchParams.get("t") ?? "";
    const got = await load(t, u.searchParams.get("d") ?? "");
    if (!got) return bad();
    const { data, decision } = got;
    const approve = decision === "approve";
    const slots = data.slots.map((s) => `<li>${escapeHtml(slotText(s, OWNER_TZ))}<br><span class="dim">${escapeHtml(slotText(s, data.tz))}</span></li>`).join("");
    return page(
      200,
      "Call request",
      `<h1>${approve ? "Approve" : "Decline"} this call request?</h1>
       <div class="box"><p><strong>${escapeHtml(data.n)}</strong> &middot; ${escapeHtml(data.e)}</p><p class="dim" style="margin:0">${escapeHtml(data.r)} &middot; ${escapeHtml(data.tz)}</p></div>
       ${slots ? `<p class="dim">Times they picked (your time, then theirs)</p><ul>${slots}</ul>` : ""}
       ${data.w ? `<p class="dim">When suits them, in their words</p><p>${escapeHtml(data.w)}</p>` : ""}
       <form method="post" action="/api/call-decision">
         <input type="hidden" name="t" value="${escapeHtml(t)}"><input type="hidden" name="d" value="${decision}">
         <button type="submit">${approve ? "Send approval to" : "Send decline to"} ${escapeHtml(data.n)}</button>
       </form>
       <p class="dim" style="margin-top:16px">${approve ? "This emails them that you'd like to chat. It doesn't schedule anything." : "This emails them a kind no."}</p>`,
    );
  }

  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  let t = "";
  let d = "";
  try {
    const form = await req.formData();
    t = String(form.get("t") ?? "");
    d = String(form.get("d") ?? "");
  } catch {
    return bad();
  }
  const got = await load(t, d);
  if (!got) return bad();
  const { data, decision } = got;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return page(500, "Not configured", `<h1>Email isn't configured</h1><p class="dim">RESEND_API_KEY is missing.</p>`);
  const ownerEmail = process.env.CONTACT_TO_EMAIL || OWNER_EMAIL;
  const fromEmail = process.env.CONTACT_FROM_EMAIL || "Dvija Patel <onboarding@resend.dev>";

  const name = escapeHtml(data.n);
  let subject = "About your call request with Dvija";
  let html: string;
  if (decision === "approve") {
    const list = data.slots.map((s) => `<li>${escapeHtml(slotText(s, data.tz))}</li>`).join("");
    const when = data.w ? `<p>You said: &ldquo;${escapeHtml(data.w)}&rdquo;</p>` : "";
    html = `<p>Hi ${name},</p>
      <p>Thanks for reaching out. Dvija would like to chat, and will email you a calendar invite ${list ? "for one of the times you picked" : "at a time that fits what you suggested"} within a couple of days:</p>
      ${list ? `<ul>${list}</ul>` : ""}${when}
      <p>If none of those work any more, just reply to this email.</p>`;
  } else {
    html = `<p>Hi ${name},</p>
      <p>Thank you for your note, and for taking the time to write it. A call isn't the right fit right now, but you're very welcome to reply to this email and Dvija will read it.</p>
      <p>Wishing you the best with it.</p>`;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: fromEmail, to: [data.e], reply_to: ownerEmail, subject, html }),
  });
  if (!res.ok) {
    console.error("Resend send failed:", await res.text());
    return page(502, "Not sent", `<h1>That didn't send</h1><p class="dim">Go back and try again, or email ${escapeHtml(data.n)} yourself.</p>`);
  }
  return page(200, "Sent", `<h1>Sent &#10003;</h1><p class="dim">${decision === "approve" ? "Approval" : "Decline"} emailed to ${name}.</p>`);
}
