import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { getMessaging, type BatchResponse, type MulticastMessage } from "firebase-admin/messaging";
import { isDemoData } from "@/core/demo";
import { adminApp, db } from "@/core/firebase/admin";
import { collections } from "@/core/schemas";
import { site } from "@/core/site";

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
  inquiryCode?: string;
};

export type StaffPushTarget = {
  uid: string;
  tokens: string[];
};

export type PushTokenRemoval = {
  uid: string;
  tokens: string[];
};

export interface PushTokenStore {
  listStaffTokens(): Promise<StaffPushTarget[]>;
  addToken(uid: string, token: string): Promise<void>;
  removeToken(uid: string, token: string): Promise<void>;
  pruneTokens(removals: PushTokenRemoval[]): Promise<void>;
}

export interface PushMessaging {
  sendEachForMulticast(message: MulticastMessage): Promise<BatchResponse>;
}

export type PushResult = {
  attempted: number;
  sent: number;
  failed: number;
  pruned: number;
  skipped?: "demo_mode" | "no_tokens";
};

export type PushDeps = {
  store?: PushTokenStore;
  messaging?: PushMessaging;
  demoMode?: boolean;
  /** Site origin for `webpush.fcmOptions.link`. Defaults to NEXT_PUBLIC_SITE_URL. */
  siteUrl?: string;
};

/** FCM error codes that mean the token is permanently invalid and should be pruned from `staff/{uid}`. */
const PERMANENT_TOKEN_ERRORS = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/mismatched-credential",
  "registration-token-not-registered",
  "invalid-registration-token",
  "mismatched-credential",
]);

const FCM_MULTICAST_LIMIT = 500;

export function isInvalidTokenErrorCode(code: string | undefined): boolean {
  return Boolean(code && PERMANENT_TOKEN_ERRORS.has(code));
}

/**
 * `webpush.fcmOptions.link` must be an absolute HTTPS URL: FCM rejects the whole message otherwise. The admin's
 * service worker (src/app/admin/sw.js/route.ts) opens `data.url` (the relative path) and only falls back to this
 * link, so it is left out when the site has no HTTPS origin (local development against the emulators).
 */
export function absolutePushLink(path: string, siteUrl: string = site.url): string | undefined {
  try {
    const url = new URL(path, siteUrl);
    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function normalizeTokenList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (trimmed.length > 0) seen.add(trimmed);
  }
  return [...seen];
}

export function firestorePushTokenStore(): PushTokenStore {
  const staffCol = () => db().collection(collections.staff);

  return {
    async listStaffTokens() {
      const snap = await staffCol().get();
      const targets: StaffPushTarget[] = [];
      for (const doc of snap.docs) {
        const data = doc.data();
        const tokens = normalizeTokenList(data?.pushTokens);
        if (tokens.length > 0) {
          targets.push({ uid: doc.id, tokens });
        }
      }
      return targets;
    },

    async addToken(uid: string, token: string) {
      await staffCol()
        .doc(uid)
        .set({ pushTokens: FieldValue.arrayUnion(token) }, { merge: true });
    },

    async removeToken(uid: string, token: string) {
      await staffCol()
        .doc(uid)
        .set({ pushTokens: FieldValue.arrayRemove(token) }, { merge: true });
    },

    async pruneTokens(removals: PushTokenRemoval[]) {
      await Promise.all(
        removals
          .filter((r) => r.tokens.length > 0)
          .map(async ({ uid, tokens }) => {
            try {
              await staffCol()
                .doc(uid)
                .set({ pushTokens: FieldValue.arrayRemove(...tokens) }, { merge: true });
            } catch (e) {
              console.error(
                "[notifications/push] failed to prune tokens",
                (e as { code?: unknown }).code ?? (e instanceof Error ? e.name : "unknown"),
              );
            }
          }),
      );
    },
  };
}

function defaultMessaging(): PushMessaging {
  return getMessaging(adminApp());
}

/** Registers a Web Push / FCM token on `staff/{uid}`. */
export async function addStaffPushToken(uid: string, token: string, store: PushTokenStore = firestorePushTokenStore()): Promise<void> {
  await store.addToken(uid, token.trim());
}

/** Removes a Web Push / FCM token from `staff/{uid}`. */
export async function removeStaffPushToken(uid: string, token: string, store: PushTokenStore = firestorePushTokenStore()): Promise<void> {
  await store.removeToken(uid, token.trim());
}

/**
 * Sends a Web Push notification via FCM to all registered tokens on `staff/{uid}`.
 * Automatically prunes permanently invalid/unregistered tokens. Never logs PII or token values.
 */
export async function sendPushToStaff(payload: PushPayload, deps: PushDeps = {}): Promise<PushResult> {
  const demo = deps.demoMode ?? isDemoData();
  if (demo) {
    return { attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "demo_mode" };
  }

  const store = deps.store ?? firestorePushTokenStore();
  const targets = await store.listStaffTokens();

  // Map each unique token to the uid(s) that own it so invalid tokens are pruned cleanly.
  const tokenOwners = new Map<string, string[]>();
  const allTokens: string[] = [];
  for (const target of targets) {
    for (const token of target.tokens) {
      const owners = tokenOwners.get(token);
      if (owners) {
        owners.push(target.uid);
      } else {
        tokenOwners.set(token, [target.uid]);
        allTokens.push(token);
      }
    }
  }

  if (allTokens.length === 0) {
    return { attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "no_tokens" };
  }

  const messaging = deps.messaging ?? defaultMessaging();
  let sent = 0;
  let failed = 0;
  const removalsByUid = new Map<string, Set<string>>();

  const data: Record<string, string> = {
    url: payload.url,
    ...(payload.inquiryCode ? { inquiryCode: payload.inquiryCode } : {}),
    ...(payload.tag ? { tag: payload.tag } : {}),
  };

  const link = absolutePushLink(payload.url, deps.siteUrl);

  for (let i = 0; i < allTokens.length; i += FCM_MULTICAST_LIMIT) {
    const chunk = allTokens.slice(i, i + FCM_MULTICAST_LIMIT);
    const message: MulticastMessage = {
      tokens: chunk,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data,
      webpush: {
        ...(link ? { fcmOptions: { link } } : {}),
        notification: {
          title: payload.title,
          body: payload.body,
          icon: "/admin/icons/icon-192.png",
          badge: "/admin/icons/icon-192.png",
          dir: "rtl",
          lang: "he",
          ...(payload.tag ? { tag: payload.tag } : {}),
        },
      },
    };

    try {
      const response = await messaging.sendEachForMulticast(message);
      sent += response.successCount;
      failed += response.failureCount;

      response.responses.forEach((res, idx) => {
        if (res.success) return;
        const code = res.error?.code;
        if (!isInvalidTokenErrorCode(code)) return;
        const badToken = chunk[idx];
        if (!badToken) return;
        const owners = tokenOwners.get(badToken) ?? [];
        for (const uid of owners) {
          let set = removalsByUid.get(uid);
          if (!set) {
            set = new Set();
            removalsByUid.set(uid, set);
          }
          set.add(badToken);
        }
      });
    } catch (e) {
      failed += chunk.length;
      console.error(
        "[notifications/push] multicast batch failed",
        (e as { code?: unknown }).code ?? (e instanceof Error ? e.name : "unknown"),
      );
    }
  }

  const removals: PushTokenRemoval[] = [];
  let pruned = 0;
  for (const [uid, tokensSet] of removalsByUid.entries()) {
    const tokens = [...tokensSet];
    pruned += tokens.length;
    removals.push({ uid, tokens });
  }

  if (removals.length > 0) {
    await store.pruneTokens(removals);
  }

  return {
    attempted: allTokens.length,
    sent,
    failed,
    pruned,
  };
}

/**
 * Sends a push to one staff member's registered devices only: the "send a test notification" action in the
 * admin's settings (`POST /api/admin/push-test`). Same delivery and token pruning as `sendPushToStaff`.
 */
export async function sendPushToStaffMember(uid: string, payload: PushPayload, deps: PushDeps = {}): Promise<PushResult> {
  const base = deps.store ?? firestorePushTokenStore();
  const store: PushTokenStore = {
    listStaffTokens: async () => (await base.listStaffTokens()).filter((target) => target.uid === uid),
    addToken: (u, t) => base.addToken(u, t),
    removeToken: (u, t) => base.removeToken(u, t),
    pruneTokens: (removals) => base.pruneTokens(removals),
  };
  return sendPushToStaff(payload, { ...deps, store });
}
