/**
 * Signed, expiring tokens for the call-request approve/decline links. Web Crypto only (crypto.subtle), so it runs on the Edge
 * runtime and in Node 20+. Format: base64url(JSON{n,e,tz,slots,r,exp}) + "." + base64url(HMAC-SHA256 of the first part).
 */

export type CallTokenData = {
  /** First name. */
  n: string;
  /** Visitor's email. */
  e: string;
  /** Visitor's IANA time zone. */
  tz: string;
  /** Proposed slots, ISO UTC. */
  slots: string[];
  /** Reason: a pill's label or their own words. */
  r: string;
  /** Optional: when suits them, in their own words (instead of, or as well as, picked slots). */
  w?: string;
  /** Expiry, ms since epoch. */
  exp: number;
};

export const CALL_TOKEN_TTL_MS = 21 * 24 * 60 * 60 * 1000;

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64Url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** Compares without stopping at the first difference. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export async function signCallToken(data: Omit<CallTokenData, "exp">, secret: string, now = Date.now()): Promise<string> {
  const body: CallTokenData = { ...data, exp: now + CALL_TOKEN_TTL_MS };
  const part = toB64Url(enc.encode(JSON.stringify(body)));
  return `${part}.${toB64Url(await hmac(secret, part))}`;
}

/** The token's data when the signature is right and it has not expired, else null. */
export async function verifyCallToken(token: string, secret: string, now = Date.now()): Promise<CallTokenData | null> {
  if (!secret || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || token.indexOf(".", dot + 1) !== -1) return null;
  const part = token.slice(0, dot);
  const sig = fromB64Url(token.slice(dot + 1));
  const bodyBytes = fromB64Url(part);
  if (!sig || !bodyBytes) return null;
  if (!sameBytes(sig, await hmac(secret, part))) return null;
  try {
    const d = JSON.parse(dec.decode(bodyBytes)) as CallTokenData;
    if (typeof d.exp !== "number" || d.exp < now) return null;
    if (typeof d.n !== "string" || typeof d.e !== "string" || typeof d.tz !== "string" || typeof d.r !== "string" || !Array.isArray(d.slots) || (d.w !== undefined && typeof d.w !== "string")) return null;
    return d;
  } catch {
    return null;
  }
}
