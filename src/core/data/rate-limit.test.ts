import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decideRateLimit, DEV_RATE_LIMIT_SALT, globalCap, rateLimitClientKey, rateLimitSalt, RateLimitMisconfigured } from "@/core/data/rate-limit";

const policy = { limit: 3, windowMs: 60_000 };

describe("decideRateLimit", () => {
  it("starts a window on the first request", () => {
    expect(decideRateLimit(null, 1000, policy)).toEqual({ allowed: true, next: { count: 1, windowStart: 1000 }, retryAfterMs: 0 });
  });

  it("allows up to the limit inside the window, then refuses without extending it", () => {
    let state = decideRateLimit(null, 0, policy).next;
    state = decideRateLimit(state, 10, policy).next;
    const third = decideRateLimit(state, 20, policy);
    expect(third.allowed).toBe(true);
    const fourth = decideRateLimit(third.next, 30_000, policy);
    expect(fourth).toEqual({ allowed: false, next: { count: 3, windowStart: 0 }, retryAfterMs: 30_000 });
  });

  it("opens a fresh window once the old one has passed, or if the clock went backwards", () => {
    const full = { count: 3, windowStart: 0 };
    expect(decideRateLimit(full, 60_000, policy)).toMatchObject({ allowed: true, next: { count: 1, windowStart: 60_000 } });
    expect(decideRateLimit({ count: 3, windowStart: 5000 }, 1000, policy)).toMatchObject({ allowed: true, next: { count: 1 } });
  });
});

describe("rateLimitClientKey", () => {
  it("is a stable hash of the IP alone that never contains it and changes with the salt", () => {
    const a = rateLimitClientKey("203.0.113.7", "s1");
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).toBe(rateLimitClientKey("203.0.113.7", "s1"));
    expect(a).not.toContain("203");
    expect(a).not.toBe(rateLimitClientKey("203.0.113.7", "s2"));
    expect(a).not.toBe(rateLimitClientKey("203.0.113.8", "s1"));
    // No client-controlled input besides the address: the signature takes nothing else.
    expect(rateLimitClientKey.length).toBeLessThanOrEqual(1);
  });
});

describe("rateLimitSalt", () => {
  it("uses the configured salt, and the development one only outside production", () => {
    expect(rateLimitSalt({ RATE_LIMIT_SALT: "s3cret", NODE_ENV: "production" })).toBe("s3cret");
    expect(rateLimitSalt({ NODE_ENV: "development" })).toBe(DEV_RATE_LIMIT_SALT);
    expect(rateLimitSalt({ NODE_ENV: "production", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" })).toBe(DEV_RATE_LIMIT_SALT);
  });

  it("fails closed in production without a real salt", () => {
    for (const env of [{ NODE_ENV: "production" }, { NODE_ENV: "production", RATE_LIMIT_SALT: " " }, { NODE_ENV: "production", RATE_LIMIT_SALT: DEV_RATE_LIMIT_SALT }]) {
      expect(() => rateLimitSalt(env)).toThrow(RateLimitMisconfigured);
    }
  });
});

describe("globalCap", () => {
  it("is full once the limit is counted in the window, and opens again in the next one", () => {
    const cap = globalCap({ limit: 2, windowMs: 60_000 });
    expect(cap.full(0)).toBe(false);
    expect(cap.count(0)).toBe(true);
    expect(cap.count(10)).toBe(true);
    expect(cap.full(20)).toBe(true);
    expect(cap.count(30)).toBe(false);
    expect(cap.full(60_000)).toBe(false);
    expect(cap.count(60_000)).toBe(true);
  });
});

/**
 * Against the Firestore emulator. Skipped in a plain `pnpm test`; run with
 * `flock /tmp/tamara-e2e.lock firebase emulators:exec --project demo-tamara "pnpm vitest run src/core/data"`.
 */
describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)("consumeRateLimit (emulator)", () => {
  let consume: typeof import("@/core/data/rate-limit").consumeRateLimit;
  let db: typeof import("@/core/firebase/admin").db;
  const key = rateLimitClientKey(`test-${Date.now()}`, "test");

  beforeAll(async () => {
    ({ consumeRateLimit: consume } = await import("@/core/data/rate-limit"));
    ({ db } = await import("@/core/firebase/admin"));
  });
  afterAll(async () => {
    await db().collection("rateLimits").doc(`test_${key}`).delete();
  });

  it("counts per client in Firestore, refuses over the limit and stores only the hash", async () => {
    const now = 1_700_000_000_000;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consume("test", key, policy, now + i));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[3]?.retryAfterSeconds).toBe(60);

    const doc = await db().collection("rateLimits").doc(`test_${key}`).get();
    expect(doc.data()?.count).toBe(3);
    expect(doc.data()?.expiresAt.toDate().getTime()).toBe(now + 60_000);
    expect(JSON.stringify(doc.data())).not.toContain("test-");

    expect((await consume("test", key, policy, now + 60_000)).allowed).toBe(true);
  });

  it("refuses keys that are not a hash", async () => {
    await expect(consume("test", "203.0.113.7", policy)).rejects.toThrow();
  });
});

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)("getPublishedProductsByIds (emulator)", () => {
  it("returns only published products that exist", async () => {
    const { getPublishedProductsByIds } = await import("@/core/data");
    const { db } = await import("@/core/firebase/admin");
    const now = new Date().toISOString();
    const base = { type: "handmade", slug: "t-item", name: "פריט בדיקה", price: { mode: "quote" }, availability: { mode: "made_to_order", leadDays: 3 }, createdAt: now, updatedAt: now };
    await db().collection("products").doc("t-pub").set({ ...base, status: "published" });
    await db().collection("products").doc("t-draft").set({ ...base, status: "draft" });
    try {
      const found = await getPublishedProductsByIds(["t-pub", "t-draft", "t-missing", "t-pub", "a/b"]);
      expect([...found.keys()]).toEqual(["t-pub"]);
      expect(found.get("t-pub")?.name).toBe("פריט בדיקה");
    } finally {
      await db().collection("products").doc("t-pub").delete();
      await db().collection("products").doc("t-draft").delete();
    }
  });
});
