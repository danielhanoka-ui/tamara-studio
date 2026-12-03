import { describe, expect, it, vi } from "vitest";
import { reconcileStaff, recordStaffGrant, type StaffDeps } from "@/core/auth/staff";
import type { StaffRecord } from "@/core/data";

function fakes(records: StaffRecord[], lists = { admin: ["owner@example.test"], support: ["support@example.test"] }) {
  const store = new Map(records.map((r) => [r.uid, r]));
  const calls: string[] = [];
  const deps: StaffDeps = {
    list: async () => [...store.values()],
    remove: async (uid) => {
      calls.push(`remove ${uid}`);
      store.delete(uid);
    },
    upsert: async (uid, m) => {
      calls.push(`upsert ${uid}`);
      store.set(uid, { uid, ...m, updatedAt: "2026-01-01T00:00:00.000Z" });
    },
    clearClaims: async (uid) => void calls.push(`claims ${uid}`),
    revoke: async (uid) => void calls.push(`revoke ${uid}`),
    lists: () => lists,
  };
  return { deps, store, calls };
}

const rec = (uid: string, email: string, role: "owner" | "support" = "support"): StaffRecord => ({ uid, email, role, updatedAt: "2026-01-01T00:00:00.000Z" });

describe("reconcileStaff", () => {
  it("removes the document, clears the claims and revokes the tokens of everyone no longer listed", async () => {
    const { deps, store, calls } = fakes([rec("o1", "owner@example.test", "owner"), rec("s1", "SUPPORT@example.test"), rec("x1", "former@example.test"), rec("bad", "")]);
    expect(await reconcileStaff(deps)).toBe(2);
    expect([...store.keys()].sort()).toEqual(["o1", "s1"]);
    expect(calls).toEqual(["remove x1", "claims x1", "revoke x1", "remove bad", "claims bad", "revoke bad"]);
  });

  it("does nothing when everyone is still listed", async () => {
    const { deps, calls } = fakes([rec("o1", "owner@example.test", "owner")]);
    expect(await reconcileStaff(deps)).toBe(0);
    expect(calls).toEqual([]);
  });
});

describe("recordStaffGrant", () => {
  it("records the person signing in, then removes those taken off the lists", async () => {
    const { deps, store, calls } = fakes([rec("x1", "former@example.test")]);
    await recordStaffGrant("o1", "owner@example.test", "owner", deps);
    expect(calls).toEqual(["upsert o1", "remove x1", "claims x1", "revoke x1"]);
    expect(store.get("o1")).toMatchObject({ email: "owner@example.test", role: "owner" });
  });

  it("does not block the sign-in when reconciliation fails, and logs no e-mail", async () => {
    const { deps } = fakes([]);
    deps.list = async () => {
      throw Object.assign(new Error("boom former@example.test"), { code: "unavailable" });
    };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recordStaffGrant("o1", "owner@example.test", "owner", deps)).resolves.toBeUndefined();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("@");
    spy.mockRestore();
  });
});
