/**
 * NOTIFICATIONS ON THE PHONE (automation A1, docs/05 section 5.4; task T209): the browser side of Web Push.
 *
 * In the app, always: a live badge on the "פניות" tab and the list of new inquiries on the Today screen, both
 * straight from the Firestore listener in data/live.tsx, plus the channel settings (`settings.notifications`:
 * push, email, quiet hours) that the server reads before it sends (src/features/notifications/notify.ts).
 *
 * Delivery to the phone, per device:
 *   1. Settings > "הפעלת התראות בטלפון הזה" (an explicit tap, never on load) asks for notification permission,
 *      then gets an FCM registration token with `firebase/messaging` (`getToken` with the public VAPID key,
 *      NEXT_PUBLIC_FIREBASE_VAPID_KEY, and the registration of the admin's own service worker, /admin/sw.js,
 *      which shows the notification: src/app/admin/sw.js/route.ts).
 *   2. The token is sent to `POST /api/admin/push-subscription` (session cookie and Origin checked there) and
 *      stored on `staff/{uid}.pushTokens`; this device keeps it under PUSH_TOKEN_KEY, which is also the
 *      "enabled on this device" flag.
 *   3. Every admin load refreshes it while permission is granted (FCM rotates tokens), and drops it from the
 *      server when permission was taken away in the browser.
 *   4. "כיבוי בטלפון הזה" and sign-out remove it (`DELETE /api/admin/push-subscription`) and revoke it with FCM.
 *   5. "שליחת התראת בדיקה" asks `POST /api/admin/push-test` to push to the signed-in user's own devices.
 *
 * iPhone: Web Push exists only in the app added to the home screen (iOS 16.4 and later); Safari tabs have no
 * PushManager, so the settings screen says how to install instead of failing silently.
 *
 * Everything that touches the browser or Firebase comes in through `PushDeps`, so the flow is unit-tested
 * (notifications.test.ts); `browserPushDeps()` is the real implementation.
 */
import { getClientApp } from "@/core/firebase/client";

/** localStorage key holding this device's registered FCM token. Not a draft key, so sign-out removes it explicitly. */
export const PUSH_TOKEN_KEY = "tm-admin-push-token";
export const ADMIN_SW_URL = "/admin/sw.js";
export const ADMIN_SW_SCOPE = "/admin";
const SUBSCRIPTION_API = "/api/admin/push-subscription";
const TEST_API = "/api/admin/push-test";

/** The public VAPID key (Firebase console > Project settings > Cloud Messaging > Web Push certificates). */
export function vapidKey(): string | undefined {
  return process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim() || undefined;
}

// ---------- state ----------

export type PushPermission = "default" | "granted" | "denied";

export type PushEnvironment = {
  /** The VAPID key is set for this build. */
  configured: boolean;
  /** The browser has service workers, PushManager and notifications (`isSupported()` of firebase/messaging). */
  supported: boolean;
  ios: boolean;
  /** Opened from the home screen (installed web app). */
  standalone: boolean;
  permission: PushPermission;
  /** A token from this device is registered (PUSH_TOKEN_KEY is set). */
  enabledHere: boolean;
};

export type PushStatus = "not_configured" | "ios_install" | "unsupported" | "denied" | "off" | "on";

export function derivePushStatus(env: PushEnvironment): PushStatus {
  if (!env.configured) return "not_configured";
  if (!env.supported) return env.ios && !env.standalone ? "ios_install" : "unsupported";
  if (env.permission === "denied") return "denied";
  if (env.permission === "granted" && env.enabledHere) return "on";
  return "off";
}

/** iPhone, iPod or iPad (iPadOS reports itself as a Mac with a touch screen). */
export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

// ---------- token flow ----------

export type PushStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type PushDeps = {
  permission: () => PushPermission;
  /** Must be the first thing an enable tap awaits: Safari only asks inside the user gesture. */
  requestPermission: () => Promise<PushPermission>;
  /** An FCM registration token for this device (subscribes it to push if needed). */
  getToken: () => Promise<string>;
  /** Revokes this device's token with FCM and unsubscribes it from push. */
  deleteToken: () => Promise<void>;
  fetch: (input: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status">>;
  storage: PushStorage | undefined;
};

export type EnablePushResult = { ok: true } | { ok: false; reason: "denied" | "dismissed" | "token" | "server" };

function stored(storage: PushStorage | undefined): string | null {
  try {
    return storage?.getItem(PUSH_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

function store(storage: PushStorage | undefined, token: string | null): void {
  try {
    if (token) storage?.setItem(PUSH_TOKEN_KEY, token);
    else storage?.removeItem(PUSH_TOKEN_KEY);
  } catch {
    // storage blocked: the device is simply not remembered as enabled
  }
}

async function sendToken(deps: PushDeps, method: "POST" | "DELETE", token: string): Promise<boolean> {
  try {
    const res = await deps.fetch(SUBSCRIPTION_API, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * The "enable on this phone" tap. Asks for permission first (synchronously inside the tap), then registers the
 * token on the server and remembers it on this device. A previous token of this device is dropped.
 */
export async function enablePush(deps: PushDeps): Promise<EnablePushResult> {
  const current = deps.permission();
  const permission = current === "default" ? await deps.requestPermission() : current;
  if (permission === "denied") return { ok: false, reason: "denied" };
  if (permission !== "granted") return { ok: false, reason: "dismissed" };

  let token: string;
  try {
    token = await deps.getToken();
  } catch {
    return { ok: false, reason: "token" };
  }
  if (!token) return { ok: false, reason: "token" };
  if (!(await sendToken(deps, "POST", token))) return { ok: false, reason: "server" };

  const previous = stored(deps.storage);
  if (previous && previous !== token) await sendToken(deps, "DELETE", previous);
  store(deps.storage, token);
  return { ok: true };
}

export type RefreshPushResult = "skipped" | "registered" | "rotated" | "removed" | "failed";

/**
 * On every admin load. Only for a device that was enabled here: re-registers the current token (FCM rotates
 * them; registering again is idempotent and repairs a token the server pruned), or, when permission was taken
 * away in the browser, removes the stale token from the server. Never asks for permission.
 */
export async function refreshPush(deps: PushDeps): Promise<RefreshPushResult> {
  const previous = stored(deps.storage);
  if (!previous) return "skipped";

  if (deps.permission() !== "granted") {
    if (await sendToken(deps, "DELETE", previous)) store(deps.storage, null);
    return "removed";
  }

  let token: string;
  try {
    token = await deps.getToken();
  } catch {
    return "failed";
  }
  if (!token || !(await sendToken(deps, "POST", token))) return "failed";
  if (token === previous) return "registered";
  await sendToken(deps, "DELETE", previous);
  store(deps.storage, token);
  return "rotated";
}

/**
 * "Turn off on this phone" and sign-out: removes the token from the server and revokes it with FCM. The device
 * forgets it either way; if the server could not be reached, the revoked token is pruned at the next send.
 * Returns whether the server confirmed the removal (true when nothing was registered).
 */
export async function disablePush(deps: PushDeps): Promise<boolean> {
  const previous = stored(deps.storage);
  if (!previous) return true;
  const removed = await sendToken(deps, "DELETE", previous);
  try {
    await deps.deleteToken();
  } catch {
    // already gone, or the browser refused: the server copy is what matters
  }
  store(deps.storage, null);
  return removed;
}

export type TestPushResult = "sent" | "no_devices" | "not_delivered" | "failed";

/** "Send a test notification": the server pushes to the signed-in user's own devices. */
export async function sendTestPush(fetcher: PushDeps["fetch"]): Promise<TestPushResult> {
  try {
    const res = await fetcher(TEST_API, { method: "POST" });
    if (res.ok) return "sent";
    if (res.status === 409) return "no_devices";
    if (res.status === 502) return "not_delivered";
    return "failed";
  } catch {
    return "failed";
  }
}

// ---------- the browser ----------

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

/**
 * Registers the admin's service worker (offline pages and push). Production only: in development its
 * cache-first rule for /_next/static would serve stale code. Registering again returns the same registration.
 */
export function registerAdminServiceWorker(): Promise<ServiceWorkerRegistration | undefined> {
  if (process.env.NODE_ENV !== "production" || typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(undefined);
  }
  return navigator.serviceWorker.register(ADMIN_SW_URL, { scope: ADMIN_SW_SCOPE }).catch(() => undefined);
}

/** The admin worker's registration once it is active (push subscriptions need an active worker). */
async function activeAdminRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
  const registration = (await navigator.serviceWorker.getRegistration(ADMIN_SW_SCOPE)) ?? (await registerAdminServiceWorker());
  if (!registration || registration.active) return registration;
  return withTimeout(navigator.serviceWorker.ready.then(() => registration), 10_000, undefined);
}

function currentPermission(): PushPermission {
  return typeof Notification === "undefined" ? "default" : Notification.permission;
}

function localStore(): PushStorage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

async function messagingToken(): Promise<string> {
  const key = vapidKey();
  if (!key) throw new Error("push_not_configured");
  const registration = await activeAdminRegistration();
  if (!registration) throw new Error("no_service_worker");
  const { getMessaging, getToken } = await import("firebase/messaging");
  // getToken (an FCM registration token) is what the server's sendEachForMulticast targets (push.ts).
  return getToken(getMessaging(getClientApp()), { vapidKey: key, serviceWorkerRegistration: registration });
}

async function revokeMessagingToken(): Promise<void> {
  const registration = typeof navigator !== "undefined" && "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration(ADMIN_SW_SCOPE) : undefined;
  if (!registration) return;
  const key = vapidKey();
  if (key && currentPermission() === "granted") {
    try {
      const { deleteToken, getMessaging, getToken } = await import("firebase/messaging");
      const messaging = getMessaging(getClientApp());
      // deleteToken needs the worker registration bound first; getToken binds it and returns the cached token.
      await getToken(messaging, { vapidKey: key, serviceWorkerRegistration: registration });
      await deleteToken(messaging);
      return;
    } catch {
      // fall through: at least end the browser's push subscription
    }
  }
  const subscription = await registration.pushManager?.getSubscription().catch(() => null);
  await subscription?.unsubscribe().catch(() => false);
}

/** The real browser and Firebase behind `PushDeps`. `timeoutMs` bounds each server call (sign-out must not hang). */
export function browserPushDeps({ timeoutMs }: { timeoutMs?: number } = {}): PushDeps {
  return {
    permission: currentPermission,
    requestPermission: () => (typeof Notification === "undefined" ? Promise.resolve("denied" as const) : Notification.requestPermission()),
    getToken: messagingToken,
    deleteToken: revokeMessagingToken,
    fetch: (input, init) => fetch(input, timeoutMs ? { ...init, signal: AbortSignal.timeout(timeoutMs) } : init),
    storage: localStore(),
  };
}

/** Reads what this device can do. `isSupported()` is async (it opens IndexedDB), hence a promise. */
export async function readPushEnvironment(): Promise<PushEnvironment> {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const ios = nav ? isIosDevice(nav.userAgent, nav.maxTouchPoints) : false;
  const standalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches || (nav as (Navigator & { standalone?: boolean }) | undefined)?.standalone === true);
  const configured = Boolean(vapidKey());
  let supported = false;
  if (configured) {
    try {
      const { isSupported } = await import("firebase/messaging");
      supported = await isSupported();
    } catch {
      supported = false;
    }
  }
  return {
    configured,
    supported,
    ios,
    standalone: Boolean(standalone),
    permission: currentPermission(),
    enabledHere: Boolean(stored(localStore())),
  };
}

/**
 * Sign-out: drops this device's token from the server while the session still exists, within a few seconds at
 * most. The device forgets the token in any case, so the next person to sign in here never inherits it.
 */
export async function disablePushOnSignOut(deps: PushDeps = browserPushDeps({ timeoutMs: 3000 }), maxMs = 5000): Promise<void> {
  await withTimeout(
    disablePush(deps).catch(() => false),
    maxMs,
    false,
  );
  store(deps.storage, null);
}
