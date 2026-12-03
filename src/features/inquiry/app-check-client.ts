"use client";

/**
 * Browser-side Firebase App Check (reCAPTCHA Enterprise) token pre-warming.
 *
 * `sendInquiryBeacon` runs synchronously inside the WhatsApp click handler (user gesture), so we warm
 * and cache the App Check token ahead of time in memory and expose `getCachedAppCheckToken()`
 * synchronously. Safe no-op in SSR, demo mode, or local emulators without a site key.
 */
import type { AppCheck } from "firebase/app-check";

let appCheckInstance: AppCheck | null = null;
let cachedToken: string | null = null;
let cachedExpiryMs = 0;
let warming = false;

const REFRESH_BUFFER_MS = 5 * 60 * 1000;

function siteKey(): string | undefined {
  return process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || undefined;
}

function hasFirebaseWebConfig(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_APP_ID);
}

/** Synchronously returns a cached, non-expired App Check token if available. */
export function getCachedAppCheckToken(now: number = Date.now()): string | undefined {
  if (!cachedToken) return undefined;
  if (cachedExpiryMs && now >= cachedExpiryMs) return undefined;
  return cachedToken;
}

/** Lazily initializes App Check and warms the in-memory token cache. Never throws. */
export function warmAppCheck(): void {
  if (typeof window === "undefined") return;
  if (process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST) return;
  const key = siteKey();
  if (!key || !hasFirebaseWebConfig()) return;
  if (cachedToken && Date.now() < cachedExpiryMs - REFRESH_BUFFER_MS) return;
  if (warming) return;

  warming = true;
  void (async () => {
    try {
      const [{ initializeAppCheck, ReCaptchaEnterpriseProvider, getToken }, { getClientApp }] = await Promise.all([
        import("firebase/app-check"),
        import("@/core/firebase/client"),
      ]);
      if (!appCheckInstance) {
        appCheckInstance = initializeAppCheck(getClientApp(), {
          provider: new ReCaptchaEnterpriseProvider(key),
          isTokenAutoRefreshEnabled: true,
        });
      }
      const result = await getToken(appCheckInstance, false);
      if (result?.token) {
        cachedToken = result.token;
        // Token TTL is configured to 3600s on Firebase App Check; refresh after 50 minutes.
        cachedExpiryMs = Date.now() + 50 * 60 * 1000;
      }
    } catch {
      // Never block the visitor's WhatsApp handoff if reCAPTCHA is blocked by a browser extension.
    } finally {
      warming = false;
    }
  })();
}
