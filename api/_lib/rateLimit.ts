/**
 * A fixed-window send limit for the coffee chat, kept in Upstash Redis over its REST API (no client library; works on the Edge).
 * Visitors are counted by a salted hash of their IP address and of their email, never the raw values. When Redis is not set up
 * or does not answer, nobody is limited: a real message is never lost to an outage.
 *
 *   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN - from the Upstash integration in Vercel (KV_REST_API_URL / KV_REST_API_TOKEN also work)
 */
const url = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

/** A short, salted SHA-256 of a value, so the store never holds an IP address or an email. */
export async function hashed(value: string): Promise<string> {
  const salt = process.env.RATE_LIMIT_SALT || process.env.CALL_DECISION_SECRET || "portfolio-chat";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${value.toLowerCase()}`));
  return Array.from(new Uint8Array(bytes).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Counts one send under `key` and says whether it went over `max` in the window. */
export async function overLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const base = url();
  const auth = token();
  if (!base || !auth) return false;
  try {
    const res = await fetch(`${base}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSeconds), "NX"],
      ]),
    });
    if (!res.ok) return false;
    const out = (await res.json()) as { result?: unknown }[];
    return Number(out?.[0]?.result) > max;
  } catch {
    return false;
  }
}

/** The visitor's IP as Vercel reports it. */
export function clientIp(req: Request): string {
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
