import { describe, expect, it, vi } from "vitest";
import { GET as getAdminSw } from "@/app/admin/sw.js/route";
import { handlePushSubscribe, handlePushTest, handlePushUnsubscribe, TEST_PUSH } from "./subscription";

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

describe("admin test notification (POST /api/admin/push-test)", () => {
  const owner = async () => ({ uid: "tamara-uid", role: "owner" as const });
  const req = (origin: string | null = ORIGIN) =>
    new Request(`${ORIGIN}/api/admin/push-test`, { method: "POST", headers: origin ? { origin } : {} });

  it("checks Origin and session before sending", async () => {
    const sendTest = vi.fn();
    expect((await handlePushTest(req("https://evil.example"), { getUser: owner, sendTest, origins: [ORIGIN] })).status).toBe(403);
    expect((await handlePushTest(req(), { getUser: async () => null, sendTest, origins: [ORIGIN] })).status).toBe(401);
    expect(sendTest).not.toHaveBeenCalled();
  });

  it("sends the test payload to the signed-in user's own devices", async () => {
    const sendTest = vi.fn(async () => ({ attempted: 2, sent: 1, failed: 1, pruned: 1 }));
    const res = await handlePushTest(req(), { getUser: owner, sendTest, origins: [ORIGIN] });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true, sent: 1, failed: 1 });
    expect(sendTest).toHaveBeenCalledWith("tamara-uid", TEST_PUSH);
    expect(TEST_PUSH.url).toBe("/admin/settings");
  });

  it("maps no devices, refused delivery and demo mode to distinct errors", async () => {
    const run = async (result: { attempted: number; sent: number; failed: number; pruned: number; skipped?: "demo_mode" | "no_tokens" }) => {
      const res = await handlePushTest(req(), { getUser: owner, sendTest: async () => result, origins: [ORIGIN] });
      return [res.status, ((await res.json()) as { error?: string }).error];
    };
    expect(await run({ attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "no_tokens" })).toEqual([409, "no_devices"]);
    expect(await run({ attempted: 1, sent: 0, failed: 1, pruned: 1 })).toEqual([502, "not_delivered"]);
    expect(await run({ attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "demo_mode" })).toEqual([503, "demo_mode"]);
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

  type Listener = (event: Record<string, unknown>) => void;
  type FakeClient = { url: string; focus: ReturnType<typeof vi.fn>; navigate: ReturnType<typeof vi.fn> };

  /** Runs the worker script against a fake `self` and returns its listeners and the calls it made. */
  async function loadWorker(clients: FakeClient[] = []) {
    const listeners = new Map<string, Listener>();
    const shown: Array<{ title: string; options: Record<string, unknown> }> = [];
    const opened: string[] = [];
    const self = {
      location: new URL("https://tamara-design.biz/admin/sw.js"),
      addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
      registration: {
        showNotification: async (title: string, options: Record<string, unknown>) => void shown.push({ title, options }),
      },
      clients: {
        matchAll: async () => clients,
        openWindow: async (url: string) => void opened.push(url),
      },
    };
    new Function("self", await getAdminSw().text())(self);
    async function dispatch(type: string, event: Record<string, unknown>) {
      let pending: Promise<unknown> = Promise.resolve();
      listeners.get(type)!({ ...event, waitUntil: (p: Promise<unknown>) => (pending = p) });
      await pending;
    }
    return { dispatch, shown, opened };
  }

  /** What FCM delivers to a plain (non-Firebase) service worker for the message push.ts builds. */
  const fcmDelivery = {
    from: "1234567890",
    fcmMessageId: "msg-1",
    notification: { title: "פנייה חדשה מהאתר", body: "מגש הגשה · כחול ים", tag: "inquiry-TM-4K7Q", dir: "rtl", lang: "he" },
    data: { url: "/admin/inquiries/TM-4K7Q-ABCD", inquiryCode: "TM-4K7Q", tag: "inquiry-TM-4K7Q" },
    fcmOptions: { link: "https://tamara-design.biz/admin/inquiries/TM-4K7Q-ABCD" },
  };

  it("shows the title, body and tag of the FCM message and keeps the admin URL for the tap", async () => {
    const sw = await loadWorker();
    await sw.dispatch("push", { data: { json: () => fcmDelivery } });
    expect(sw.shown).toHaveLength(1);
    expect(sw.shown[0]?.title).toBe("פנייה חדשה מהאתר");
    expect(sw.shown[0]?.options).toMatchObject({
      body: "מגש הגשה · כחול ים",
      tag: "inquiry-TM-4K7Q",
      dir: "rtl",
      lang: "he",
      data: { url: "/admin/inquiries/TM-4K7Q-ABCD", inquiryCode: "TM-4K7Q" },
    });
  });

  it("falls back to the absolute fcmOptions link and never opens a URL outside the admin", async () => {
    const sw = await loadWorker();
    await sw.dispatch("push", { data: { json: () => ({ notification: { title: "t", body: "b" }, fcmOptions: { link: "https://tamara-design.biz/admin/orders" } }) } });
    await sw.dispatch("push", { data: { json: () => ({ notification: { title: "t" }, data: { url: "https://evil.example/admin" } }) } });
    expect(sw.shown.map((n) => (n.options.data as { url: string }).url)).toEqual(["/admin/orders", "/admin"]);
  });

  it("opens the target screen on tap, or focuses and navigates an open admin window", async () => {
    const notification = { close: vi.fn(), data: { url: "/admin/inquiries/TM-4K7Q-ABCD" } };
    const cold = await loadWorker();
    await cold.dispatch("notificationclick", { notification });
    expect(notification.close).toHaveBeenCalled();
    expect(cold.opened).toEqual(["https://tamara-design.biz/admin/inquiries/TM-4K7Q-ABCD"]);

    const client: FakeClient = { url: "https://tamara-design.biz/admin", focus: vi.fn(), navigate: vi.fn(async () => null) };
    client.focus.mockResolvedValue(client);
    const warm = await loadWorker([client]);
    await warm.dispatch("notificationclick", { notification });
    expect(client.focus).toHaveBeenCalled();
    expect(client.navigate).toHaveBeenCalledWith("https://tamara-design.biz/admin/inquiries/TM-4K7Q-ABCD");
    expect(warm.opened).toEqual([]);

    // A window the worker does not control yet refuses navigate(): a new window opens instead.
    const uncontrolled: FakeClient = { url: "https://tamara-design.biz/admin/more", focus: vi.fn(), navigate: vi.fn(async () => Promise.reject(new TypeError("not controlled"))) };
    uncontrolled.focus.mockResolvedValue(uncontrolled);
    const fallback = await loadWorker([uncontrolled]);
    await fallback.dispatch("notificationclick", { notification });
    expect(fallback.opened).toEqual(["https://tamara-design.biz/admin/inquiries/TM-4K7Q-ABCD"]);
  });
});
