/**
 * The visitor's measurement choice, stored on their device only (docs/legal/05-consent-texts.md section 1).
 * Nothing is measured until the choice is "analytics". Every storage access is guarded: with storage blocked
 * the choice lives in memory for the rest of the visit and the banner still works.
 */

export type ConsentChoice = "necessary" | "analytics";

export const CONSENT_KEY = "tamara.consent.v1";
/** A choice older than this is asked again. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export function serializeConsent(choice: ConsentChoice, now: number = Date.now()): string {
  return JSON.stringify({ v: 1, choice, at: now });
}

/** Returns the stored choice, or null when there is none, it is malformed, or it has expired. */
export function parseConsent(raw: string | null, now: number = Date.now()): ConsentChoice | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; choice?: unknown; at?: unknown };
    if (value.v !== 1 || (value.choice !== "necessary" && value.choice !== "analytics") || typeof value.at !== "number") return null;
    if (now - value.at > CONSENT_MAX_AGE_MS || value.at > now + 60_000) return null;
    return value.choice;
  } catch {
    return null;
  }
}

/* ---------- browser store ---------- */

let memoryChoice: ConsentChoice | null = null;
let settingsOpen = false;
let opener: Element | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

export function getConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_KEY));
  } catch {
    return memoryChoice;
  }
}

export function setConsent(choice: ConsentChoice): void {
  memoryChoice = choice;
  try {
    window.localStorage.setItem(CONSENT_KEY, serializeConsent(choice));
  } catch {
    // Storage blocked: the in-memory choice applies until the page is closed.
  }
  settingsOpen = false;
  notify();
}

/** Reopens the banner (the "הגדרות פרטיות" control). Remembers what had focus so it can be restored. */
export function openConsentSettings(): void {
  opener = typeof document === "undefined" ? null : document.activeElement;
  settingsOpen = true;
  notify();
}

/** Closes a reopened banner without changing the choice (Escape). */
export function closeConsentSettings(): void {
  settingsOpen = false;
  notify();
}

export function takeOpener(): Element | null {
  const o = opener;
  opener = null;
  return o;
}

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_KEY || e.key === null) listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** A stable primitive for `useSyncExternalStore`: "<choice|none>|<open|closed>". */
export function consentSnapshot(): string {
  return `${getConsent() ?? "none"}|${settingsOpen ? "open" : "closed"}`;
}

export function decodeSnapshot(s: string): { choice: ConsentChoice | null; open: boolean } {
  const [choice, open] = s.split("|");
  return { choice: choice === "necessary" || choice === "analytics" ? choice : null, open: open === "open" };
}
