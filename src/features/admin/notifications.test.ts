import { describe, expect, it, vi } from "vitest";
import {
  derivePushStatus,
  disablePush,
  disablePushOnSignOut,
  enablePush,
  isIosDevice,
  PUSH_TOKEN_KEY,
  refreshPush,
  sendTestPush,
  type PushDeps,
  type PushEnvironment,
  type PushPermission,
} from "./notifications";

const base: PushEnvironment = { configured: true, supported: true, ios: false, standalone: false, permission: "default", enabledHere: false };

describe("push status on this device", () => {
  it("says the server is not set up before anything else", () => {
    expect(derivePushStatus({ ...base, configured: false, supported: false, ios: true })).toBe("not_configured");
  });

  it("asks iPhone users in Safari to add the site to the home screen", () => {
    expect(derivePushStatus({ ...base, supported: false, ios: true, standalone: false })).toBe("ios_install");
    // Installed but still no push (iOS before 16.4), or another browser without push: not supported.
    expect(derivePushStatus({ ...base, supported: false, ios: true, standalone: true })).toBe("unsupported");
    expect(derivePushStatus({ ...base, supported: false })).toBe("unsupported");
  });

  it("follows the permission and whether this device registered a token", () => {
    expect(derivePushStatus({ ...base, permission: "denied", enabledHere: true })).toBe("denied");
    expect(derivePushStatus({ ...base, permission: "default" })).toBe("off");
    expect(derivePushStatus({ ...base, permission: "granted" })).toBe("off"); // turned off here, permission kept
    expect(derivePushStatus({ ...base, permission: "default", enabledHere: true })).toBe("off");
    expect(derivePushStatus({ ...base, permission: "granted", enabledHere: true })).toBe("on");
  });

  it("recognises iPhone and iPad, including iPadOS posing as a Mac", () => {
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", 5)).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", 0)).toBe(false);
    expect(isIosDevice("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/126.0 Mobile")).toBe(false);
  });
});

type Call = { url: string; method: string; token?: string };

function harness(opts: { permission?: PushPermission; ask?: PushPermission; token?: string | Error; stored?: string; status?: number | ((call: Call) => number) } = {}) {
  let permission: PushPermission = opts.permission ?? "default";
  const mem = new Map<string, string>(opts.stored ? [[PUSH_TOKEN_KEY, opts.stored]] : []);
  const calls: Call[] = [];
  const order: string[] = [];
  const deps: PushDeps = {
    permission: () => permission,
    requestPermission: vi.fn(async () => {
      order.push("requestPermission");
      permission = opts.ask ?? "granted";
      return permission;
    }),
    getToken: vi.fn(async () => {
      order.push("getToken");
      if (opts.token instanceof Error) throw opts.token;
      return opts.token ?? "fcm-token-new-1234567890";
    }),
    deleteToken: vi.fn(async () => void order.push("deleteToken")),
    fetch: vi.fn(async (url: string, init: RequestInit) => {
      const call: Call = { url, method: String(init.method), ...(init.body ? { token: (JSON.parse(String(init.body)) as { token: string }).token } : {}) };
      calls.push(call);
      order.push(`${call.method} ${url}`);
      const status = typeof opts.status === "function" ? opts.status(call) : (opts.status ?? 200);
      return { ok: status >= 200 && status < 300, status };
    }),
    storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) },
  };
  return { deps, calls, order, stored: () => mem.get(PUSH_TOKEN_KEY) ?? null };
}

describe("enabling push on this device", () => {
  it("asks for permission first, then registers the token on the server and remembers it", async () => {
    const h = harness();
    expect(await enablePush(h.deps)).toEqual({ ok: true });
    expect(h.order).toEqual(["requestPermission", "getToken", "POST /api/admin/push-subscription"]);
    expect(h.calls[0]).toEqual({ url: "/api/admin/push-subscription", method: "POST", token: "fcm-token-new-1234567890" });
    expect(h.stored()).toBe("fcm-token-new-1234567890");
  });

  it("does not ask again when permission was already granted, and drops this device's old token", async () => {
    const h = harness({ permission: "granted", stored: "fcm-token-old-1234567890" });
    expect(await enablePush(h.deps)).toEqual({ ok: true });
    expect(h.deps.requestPermission).not.toHaveBeenCalled();
    expect(h.calls.map((c) => `${c.method} ${c.token}`)).toEqual(["POST fcm-token-new-1234567890", "DELETE fcm-token-old-1234567890"]);
    expect(h.stored()).toBe("fcm-token-new-1234567890");
  });

  it("reports a refusal, a dismissed prompt, a token failure and a server failure without remembering anything", async () => {
    const denied = harness({ ask: "denied" });
    expect(await enablePush(denied.deps)).toEqual({ ok: false, reason: "denied" });
    expect(denied.deps.getToken).not.toHaveBeenCalled();

    const blocked = harness({ permission: "denied" });
    expect(await enablePush(blocked.deps)).toEqual({ ok: false, reason: "denied" });
    expect(blocked.deps.requestPermission).not.toHaveBeenCalled();

    const dismissed = harness({ ask: "default" });
    expect(await enablePush(dismissed.deps)).toEqual({ ok: false, reason: "dismissed" });

    const noToken = harness({ token: new Error("messaging/token-subscribe-failed") });
    expect(await enablePush(noToken.deps)).toEqual({ ok: false, reason: "token" });
    expect(noToken.calls).toEqual([]);

    const server = harness({ status: 500 });
    expect(await enablePush(server.deps)).toEqual({ ok: false, reason: "server" });
    for (const h of [denied, blocked, dismissed, noToken, server]) expect(h.stored()).toBeNull();
  });
});

describe("refreshing the token on admin load", () => {
  it("does nothing on a device where push was never enabled", async () => {
    const h = harness({ permission: "granted" });
    expect(await refreshPush(h.deps)).toBe("skipped");
    expect(h.deps.getToken).not.toHaveBeenCalled();
    expect(h.deps.requestPermission).not.toHaveBeenCalled();
    expect(h.calls).toEqual([]);
  });

  it("re-registers the same token, and swaps a rotated one", async () => {
    const same = harness({ permission: "granted", stored: "fcm-token-new-1234567890" });
    expect(await refreshPush(same.deps)).toBe("registered");
    expect(same.calls.map((c) => c.method)).toEqual(["POST"]);

    const rotated = harness({ permission: "granted", stored: "fcm-token-old-1234567890" });
    expect(await refreshPush(rotated.deps)).toBe("rotated");
    expect(rotated.calls.map((c) => `${c.method} ${c.token}`)).toEqual(["POST fcm-token-new-1234567890", "DELETE fcm-token-old-1234567890"]);
    expect(rotated.stored()).toBe("fcm-token-new-1234567890");
  });

  it("removes the token from the server when permission was taken away, never asking again", async () => {
    const h = harness({ permission: "denied", stored: "fcm-token-old-1234567890" });
    expect(await refreshPush(h.deps)).toBe("removed");
    expect(h.deps.requestPermission).not.toHaveBeenCalled();
    expect(h.calls).toEqual([{ url: "/api/admin/push-subscription", method: "DELETE", token: "fcm-token-old-1234567890" }]);
    expect(h.stored()).toBeNull();
  });

  it("keeps the stored token for the next try when the server or FCM fails", async () => {
    const server = harness({ permission: "granted", stored: "fcm-token-old-1234567890", status: 503 });
    expect(await refreshPush(server.deps)).toBe("failed");
    expect(server.stored()).toBe("fcm-token-old-1234567890");

    const fcm = harness({ permission: "granted", stored: "fcm-token-old-1234567890", token: new Error("offline") });
    expect(await refreshPush(fcm.deps)).toBe("failed");
    expect(fcm.stored()).toBe("fcm-token-old-1234567890");
  });
});

describe("turning push off and signing out", () => {
  it("removes the token from the server, revokes it with FCM and forgets it", async () => {
    const h = harness({ permission: "granted", stored: "fcm-token-old-1234567890" });
    expect(await disablePush(h.deps)).toBe(true);
    expect(h.order).toEqual(["DELETE /api/admin/push-subscription", "deleteToken"]);
    expect(h.stored()).toBeNull();
  });

  it("forgets the token on this device even when the server cannot be reached", async () => {
    const h = harness({ permission: "granted", stored: "fcm-token-old-1234567890", status: 500 });
    expect(await disablePush(h.deps)).toBe(false);
    expect(h.deps.deleteToken).toHaveBeenCalled();
    expect(h.stored()).toBeNull();
  });

  it("is a no-op where push was never enabled", async () => {
    const h = harness({ permission: "granted" });
    expect(await disablePush(h.deps)).toBe(true);
    expect(h.calls).toEqual([]);
    expect(h.deps.deleteToken).not.toHaveBeenCalled();
  });

  it("sign-out removes the server copy, and never waits longer than its limit", async () => {
    const h = harness({ permission: "granted", stored: "fcm-token-old-1234567890" });
    await disablePushOnSignOut(h.deps);
    expect(h.calls).toEqual([{ url: "/api/admin/push-subscription", method: "DELETE", token: "fcm-token-old-1234567890" }]);
    expect(h.stored()).toBeNull();

    const hanging = harness({ permission: "granted", stored: "fcm-token-old-1234567890" });
    hanging.deps.fetch = () => new Promise(() => {});
    await disablePushOnSignOut(hanging.deps, 20);
    expect(hanging.stored()).toBeNull(); // the next person to sign in here never inherits it
  });
});

describe("test notification", () => {
  it("maps the server's answer", async () => {
    const answer = (status: number) => async () => ({ ok: status === 200, status });
    expect(await sendTestPush(answer(200))).toBe("sent");
    expect(await sendTestPush(answer(409))).toBe("no_devices");
    expect(await sendTestPush(answer(502))).toBe("not_delivered");
    expect(await sendTestPush(answer(401))).toBe("failed");
    expect(await sendTestPush(async () => Promise.reject(new TypeError("offline")))).toBe("failed");
  });

  it("posts to the test route", async () => {
    const fetcher = vi.fn(async () => ({ ok: true, status: 200 }));
    await sendTestPush(fetcher);
    expect(fetcher).toHaveBeenCalledWith("/api/admin/push-test", { method: "POST" });
  });
});
