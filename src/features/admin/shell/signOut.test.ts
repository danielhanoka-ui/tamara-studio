import { describe, expect, it } from "vitest";
import { clearAdminCaches, clearAdminDrafts } from "./signOut";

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
});
