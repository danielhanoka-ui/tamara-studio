import { describe, expect, it, vi } from "vitest";

const order: string[] = [];
vi.mock("@/features/admin/notifications", () => ({ disablePushOnSignOut: vi.fn(async () => void order.push("push token removed")) }));
vi.mock("@/core/auth/client", () => ({ signOutAdmin: vi.fn(async () => void order.push("session ended")) }));
vi.mock("@/core/firebase/client", () => ({ getClientFirestore: () => ({}) }));
vi.mock("firebase/firestore", () => ({ terminate: async () => {}, clearIndexedDbPersistence: async () => {} }));

const { clearAdminCaches, clearAdminDrafts, signOutEverywhere } = await import("./signOut");

describe("sign-out clean-up", () => {
  it("removes every admin form draft and leaves the visitor's own keys alone", () => {
    const m = new Map([
      ["tm-admin-draft:convert:TM-AAAA", "{}"],
      ["tm-admin-draft:product:new", "{}"],
      ["tm-wishlist", "[]"],
    ]);
    const store = { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => void m.delete(k) };
    expect(clearAdminDrafts(store)).toBe(2);
    expect([...m.keys()]).toEqual(["tm-wishlist"]);
    expect(clearAdminDrafts(undefined)).toBe(0);
  });

  it("deletes the service worker's admin caches only", async () => {
    const names = new Set(["tm-admin-v1", "tm-admin-v0", "other"]);
    await clearAdminCaches({ keys: async () => [...names], delete: async (k: string) => names.delete(k) });
    expect([...names]).toEqual(["other"]);
    await expect(clearAdminCaches(undefined)).resolves.toBeUndefined();
  });

  it("removes this device's push token while the session still exists", async () => {
    await signOutEverywhere();
    expect(order).toEqual(["push token removed", "session ended"]);
  });
});
