import { describe, expect, it, vi } from "vitest";
import { GET as getAdminSw } from "@/app/admin/sw.js/route";
import { handlePushSubscribe, handlePushUnsubscribe } from "./subscription";

const ORIGIN = "https://tamara-design.biz";

function makeReq(method: "POST" | "DELETE", body: unknown, origin: string | null = ORIGIN): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (origin !== null) headers.origin = origin;
  return new Request(`${ORIGIN}/api/admin/push-subscription`, {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

describe("admin push-subscription handlers", () => {
  it("rejects missing or foreign Origin with 403", async () => {
    const res = await handlePushSubscribe(makeReq("POST", { token: "fcm-token-1234567890" }, "https://evil.example"), {
      getUser: async () => ({ uid: "u1", role: "owner" }),
      origins: [ORIGIN],
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbidden_origin" });
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await handlePushSubscribe(makeReq("POST", { token: "fcm-token-1234567890" }), {
      getUser: async () => null,
      origins: [ORIGIN],
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "no_session" });
  });

  it("rejects short or missing tokens with 400", async () => {
    const res = await handlePushSubscribe(makeReq("POST", { token: "short" }), {
      getUser: async () => ({ uid: "u1", role: "owner" }),
      origins: [ORIGIN],
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
  });

  it("registers token for authenticated admin user on POST", async () => {
    const addToken = vi.fn(async () => {});
    const res = await handlePushSubscribe(makeReq("POST", { token: "fcm-device-token-abcdef123456" }), {
      getUser: async () => ({ uid: "tamara-uid", role: "owner" }),
      addToken,
      origins: [ORIGIN],
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true });
    expect(addToken).toHaveBeenCalledWith("tamara-uid", "fcm-device-token-abcdef123456");
  });

  it("removes token for authenticated admin user on DELETE", async () => {
    const removeToken = vi.fn(async () => {});
    const res = await handlePushUnsubscribe(makeReq("DELETE", { token: "fcm-device-token-abcdef123456" }), {
      getUser: async () => ({ uid: "tamara-uid", role: "support" }),
      removeToken,
      origins: [ORIGIN],
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true });
    expect(removeToken).toHaveBeenCalledWith("tamara-uid", "fcm-device-token-abcdef123456");
  });
});

describe("admin service worker (/admin/sw.js)", () => {
  it("serves valid JavaScript with push and notificationclick listeners", async () => {
    const res = getAdminSw();
    expect(res.status).toBe(200);
    expect(res.headers.get("service-worker-allowed")).toBe("/admin");
    expect(res.headers.get("content-type")).toContain("text/javascript");

    const script = await res.text();
    expect(script).toContain('self.addEventListener("push"');
    expect(script).toContain('self.addEventListener("notificationclick"');
    expect(script).toContain("showNotification");
    expect(script).toContain("openWindow");
    // Verify the generated service worker script is syntactically valid JS.
    expect(() => new Function(script)).not.toThrow();
  });
});
