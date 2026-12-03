/**
 * Consent-gated GA4. Nothing here runs, and no request to a Google host is made, until the visitor has chosen
 * "analytics" AND a measurement ID is configured. Defaults: no ad storage, no ad personalisation, no Google
 * signals, IP anonymisation on, page views sent by us with a sanitised address.
 */
import { getConsent, type ConsentChoice } from "./consent";
import { sanitizeEvent, type EventName, type EventParams } from "./events";

/** GA4 measurement IDs look like G-ABC123DEF4. Anything else is treated as "not configured". */
export function validMeasurementId(id: string | undefined | null): id is string {
  return typeof id === "string" && /^G-[A-Z0-9]{4,16}$/.test(id);
}

/** The loader decision, kept pure so it can be tested without a browser. */
export function shouldLoadAnalytics(choice: ConsentChoice | null, measurementId: string | undefined | null): measurementId is string {
  return choice === "analytics" && validMeasurementId(measurementId);
}

export const GA_SCRIPT_ORIGIN = "https://www.googletagmanager.com";

/** Paths whose address carries a personal link or code: reported to GA as a generic "/private" page. */
const PRIVATE_PREFIXES = ["/i/", "/o/", "/admin", "/api", "/dev", "/list"];

/** The `page_location` to report: origin plus path, no query string, no hash, no personal links. */
export function pageLocationFor(origin: string, pathname: string): string {
  const path = PRIVATE_PREFIXES.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p)) ? "/private" : pathname;
  return `${origin}${path}`;
}

type Gtag = (...args: unknown[]) => void;
type GaWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag };
const flags = (w: GaWindow) => w as unknown as Record<string, unknown>;

let injected = false;

/** Loads gtag.js once. Calling it again after `revokeAnalytics` simply re-enables measurement. */
export function loadAnalytics(measurementId: string, win: GaWindow = window as GaWindow, doc: Document = document): void {
  flags(win)[`ga-disable-${measurementId}`] = false;
  if (injected) return;
  injected = true;

  win.dataLayer = win.dataLayer ?? [];
  win.gtag = function gtag() {
    // gtag.js reads the `arguments` object itself from the data layer, not an array.
    win.dataLayer!.push(arguments);
  };
  win.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  win.gtag("js", new Date());
  win.gtag("config", measurementId, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    send_page_view: false,
    cookie_flags: "SameSite=Lax;Secure",
  });

  const script = doc.createElement("script");
  script.async = true;
  script.src = `${GA_SCRIPT_ORIGIN}/gtag/js?id=${encodeURIComponent(measurementId)}`;
  doc.head.appendChild(script);
}

/** Stops measurement and deletes the GA cookies, for a visitor who changes their mind. */
export function revokeAnalytics(measurementId: string | undefined | null, win: GaWindow = window as GaWindow, doc: Document = document): void {
  if (validMeasurementId(measurementId)) flags(win)[`ga-disable-${measurementId}`] = true;
  const host = win.location.hostname;
  const domains = new Set<string>(["", host, `.${host}`]);
  const parts = host.split(".");
  for (let i = 1; i < parts.length - 1; i++) domains.add(`.${parts.slice(i).join(".")}`);
  for (const pair of doc.cookie.split(";")) {
    const name = pair.split("=")[0]?.trim();
    if (!name || !(name === "_ga" || name.startsWith("_ga_") || name === "_gid" || name.startsWith("_gat"))) continue;
    for (const d of domains) doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ""}`;
  }
}

/** Sends a page view for `pathname` (sanitised). Query strings and personal links never leave the browser. */
export function sendPageView(pathname: string, win: GaWindow = window as GaWindow, doc: Document = document): void {
  if (!win.gtag || /^\/(admin|dev|api)(\/|$)/.test(pathname)) return; // the owner's own work is not measured
  const location = pageLocationFor(win.location.origin, pathname);
  win.gtag("set", { page_location: location, page_path: new URL(location).pathname });
  win.gtag("event", "page_view", { page_title: location.endsWith("/private") ? "private" : doc.title });
}

/* ---------- typed event API ---------- */

export type TrackerDeps = {
  getConsent: () => ConsentChoice | null;
  /** True once the loader has run. */
  isReady: () => boolean;
  send: (event: string, params: Record<string, string | number>) => void;
};

/** Builds a `track` function. Exported for tests; the app uses the default `track` below. */
export function createTracker(deps: TrackerDeps) {
  return function track<E extends EventName>(event: E, params: EventParams<E>): void {
    // No consent, or analytics not loaded (no ID configured): a no-op. Nothing is queued for later.
    if (deps.getConsent() !== "analytics" || !deps.isReady()) return;
    const clean = sanitizeEvent(event, params);
    if (clean) deps.send(event, clean);
  };
}

export const track = createTracker({
  getConsent,
  isReady: () => injected && typeof window !== "undefined" && typeof (window as GaWindow).gtag === "function",
  send: (event, params) => (window as GaWindow).gtag?.("event", event, params),
});
