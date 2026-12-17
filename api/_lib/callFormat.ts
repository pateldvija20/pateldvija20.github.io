/** Small helpers shared by api/contact.ts and api/call-decision.ts (an underscore folder is not a route on Vercel). */

/** Duplicated from src/tabletop/content.ts (CALL_HOURS), since the API cannot import from src. Keep the two in step. */
export const OWNER_TZ = "America/Los_Angeles";
export const OWNER_EMAIL = "pateldvija20@gmail.com";

export function escapeHtml(value: string): string {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function slotText(iso: string, tz: string): string {
  try {
    return `${new Intl.DateTimeFormat("en", { timeZone: tz, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso))} (${tz})`;
  } catch {
    return iso;
  }
}

export function validZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return typeof tz === "string" && tz.length > 0 && tz.length <= 64;
  } catch {
    return false;
  }
}

/** Strips control characters (so a name cannot break a subject or header line) and caps the length. */
export function oneLine(v: unknown, max: number): string {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
