/**
 * Event counts through Umami (cloud.umami.is). Loaded only on the live build and only when VITE_UMAMI_WEBSITE_ID is set
 * (Vercel → Project → Settings → Environment Variables), so local work and preview runs never send anything.
 * Umami sets no cookies, so no consent banner is needed.
 */
declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string | number>) => void };
  }
}

const WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined;

export function loadAnalytics(): void {
  if (!import.meta.env.PROD || !WEBSITE_ID || document.querySelector("script[data-website-id]")) return;
  const s = document.createElement("script");
  s.defer = true;
  s.src = "https://cloud.umami.is/script.js";
  s.dataset.websiteId = WEBSITE_ID;
  document.head.appendChild(s);
}

/** Count one event. A no-op until the Umami script has loaded (or when it is blocked or not set up). */
export function track(name: string, data?: Record<string, string | number>): void {
  try {
    window.umami?.track(name, data);
  } catch {
    // Counting must never break the page.
  }
}
