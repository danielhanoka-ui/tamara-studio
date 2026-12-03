/**
 * Per-client rate limiting backed by Firestore (`rateLimits`). A fixed window per client: simple, cheap
 * (one transaction per request) and good enough against a script hammering a public endpoint.
 *
 * The client is its IP address only, as the trusted proxy reported it (clientIp in
 * src/features/inquiry/server/request.ts); nothing the client controls, such as the user agent, is part of the
 * key, so a script cannot get a fresh bucket per request.
 *
 * Privacy: only a salted SHA-256 of the address is stored; the raw IP is never written anywhere. RATE_LIMIT_SALT
 * (Secret Manager, apphosting.yaml) keeps the hashes from being reversed by enumerating the IPv4 space; in
 * production without it the limiter refuses to run (fail closed). Documents carry `expiresAt`; a TTL policy on
 * that field (infra/setup.sh) deletes them.
 *
 * A second, coarse line of defence is the in-memory global cap (`globalCap`): a ceiling per minute for the whole
 * endpoint on each server instance, checked before Firestore is touched.
 */
import { isDemoData } from "@/core/demo";
import "server-only";
import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "@/core/firebase/admin";
import { collections, RateLimitCounter } from "@/core/schemas";

export type RateLimitPolicy = { limit: number; windowMs: number };
export type RateLimitState = { count: number; windowStart: number };
export type RateLimitDecision = { allowed: boolean; next: RateLimitState; retryAfterMs: number };

/** Pure decision: what the counter becomes and whether this request may pass. */
export function decideRateLimit(prev: RateLimitState | null, now: number, policy: RateLimitPolicy): RateLimitDecision {
  const expired = !prev || now - prev.windowStart >= policy.windowMs || now < prev.windowStart;
  if (expired) return { allowed: true, next: { count: 1, windowStart: now }, retryAfterMs: 0 };
  if (prev.count >= policy.limit) {
    return { allowed: false, next: prev, retryAfterMs: prev.windowStart + policy.windowMs - now };
  }
  return { allowed: true, next: { count: prev.count + 1, windowStart: prev.windowStart }, retryAfterMs: 0 };
}

/** Used only in development and against the emulators. */
export const DEV_RATE_LIMIT_SALT = "tamara-rl-dev";

export class RateLimitMisconfigured extends Error {
  constructor() {
    super("RATE_LIMIT_SALT is not set");
  }
}

/**
 * The salt for client hashes. In production (NODE_ENV=production and not against the emulators) a missing salt,
 * or the development one, throws `RateLimitMisconfigured`: the endpoint then refuses requests rather than store
 * hashes anyone could reverse.
 */
export function rateLimitSalt(env: Record<string, string | undefined> = process.env): string {
  // Demo mode stores nothing, so there is no hash to protect.
  if (isDemoData(env)) return DEV_RATE_LIMIT_SALT;
  const salt = env.RATE_LIMIT_SALT?.trim();
  const production = env.NODE_ENV === "production" && !env.FIRESTORE_EMULATOR_HOST;
  if (salt && salt !== DEV_RATE_LIMIT_SALT) return salt;
  if (production) throw new RateLimitMisconfigured();
  return DEV_RATE_LIMIT_SALT;
}

/** Salted, truncated hash of the client's IP address. Only this value is stored. */
export function rateLimitClientKey(ip: string, salt: string = rateLimitSalt()): string {
  return createHash("sha256").update(`${salt}\u0000${ip}`).digest("hex").slice(0, 32);
}

/**
 * A fixed-window counter in memory, for the global cap. Per server instance, so the real ceiling is the limit
 * times the number of instances (apphosting.yaml: at most 4). `full` is checked before any Firestore work;
 * `count` only once a request has passed the per-client limit, so one noisy client cannot use it up.
 */
export function globalCap(policy: RateLimitPolicy) {
  let state: RateLimitState | null = null;
  return {
    full(now: number = Date.now()): boolean {
      const expired = !state || now - state.windowStart >= policy.windowMs || now < state.windowStart;
      return !expired && state!.count >= policy.limit;
    },
    count(now: number = Date.now()): boolean {
      const d = decideRateLimit(state, now, policy);
      state = d.next;
      return d.allowed;
    },
  };
}

/**
 * Counts one request for `clientKey` within `scope` (e.g. "inquiries"). Returns whether it is allowed.
 * A denied request does not extend the window.
 */
export async function consumeRateLimit(
  scope: string,
  clientKey: string,
  policy: RateLimitPolicy,
  now: number = Date.now(),
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  if (!/^[a-z0-9-]{1,32}$/.test(scope) || !/^[0-9a-f]{8,64}$/.test(clientKey)) throw new Error("Invalid rate limit key");
  // Demo mode has no database; the in-memory global cap in the route still applies.
  if (isDemoData()) return { allowed: true, retryAfterSeconds: 0 };
  const ref = db().collection(collections.rateLimits).doc(`${scope}_${clientKey}`);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    let prev: RateLimitState | null = null;
    if (snap.exists) {
      const raw = snap.data() ?? {};
      const expiresAt = raw.expiresAt instanceof Timestamp ? raw.expiresAt.toDate() : raw.expiresAt;
      const parsed = RateLimitCounter.safeParse({ ...raw, expiresAt });
      if (parsed.success) prev = { count: parsed.data.count, windowStart: parsed.data.windowStart };
    }
    const decision = decideRateLimit(prev, now, policy);
    if (decision.allowed) {
      const doc: RateLimitCounter = { ...decision.next, expiresAt: new Date(decision.next.windowStart + policy.windowMs) };
      tx.set(ref, { ...doc, expiresAt: Timestamp.fromDate(doc.expiresAt) });
    }
    return { allowed: decision.allowed, retryAfterSeconds: Math.ceil(decision.retryAfterMs / 1000) };
  });
}
