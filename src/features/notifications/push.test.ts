import type { BatchResponse, MulticastMessage } from "firebase-admin/messaging";
import { describe, expect, it, vi } from "vitest";
import {
  absolutePushLink,
  addStaffPushToken,
  isInvalidTokenErrorCode,
  removeStaffPushToken,
  sendPushToStaff,
  sendPushToStaffMember,
  type PushMessaging,
  type PushTokenRemoval,
  type PushTokenStore,
} from "./push";

function mockStore(targets: Array<{ uid: string; tokens: string[] }> = []): PushTokenStore & {
  added: Array<{ uid: string; token: string }>;
  removed: Array<{ uid: string; token: string }>;
  pruned: PushTokenRemoval[];
} {
  const added: Array<{ uid: string; token: string }> = [];
  const removed: Array<{ uid: string; token: string }> = [];
  const pruned: PushTokenRemoval[] = [];
  return {
    added,
    removed,
    pruned,
    async listStaffTokens() {
      return targets;
    },
    async addToken(uid, token) {
      added.push({ uid, token });
    },
    async removeToken(uid, token) {
      removed.push({ uid, token });
    },
    async pruneTokens(removals) {
      pruned.push(...removals);
    },
  };
}

describe("notifications/push", () => {
  it("skips cleanly in demo mode", async () => {
    const store = mockStore([{ uid: "u1", tokens: ["tok-1"] }]);
    const messaging: PushMessaging = {
      sendEachForMulticast: vi.fn(),
    };
    const res = await sendPushToStaff(
      { title: "פנייה חדשה", body: "מגש אפוקסי", url: "/admin/inquiries" },
      { store, messaging, demoMode: true },
    );
    expect(res).toEqual({ attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "demo_mode" });
    expect(messaging.sendEachForMulticast).not.toHaveBeenCalled();
  });

  it("returns no_tokens when no staff device is registered", async () => {
    const store = mockStore([]);
    const messaging: PushMessaging = {
      sendEachForMulticast: vi.fn(),
    };
    const res = await sendPushToStaff(
      { title: "פנייה חדשה", body: "מגש אפוקסי", url: "/admin/inquiries" },
      { store, messaging, demoMode: false },
    );
    expect(res).toEqual({ attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "no_tokens" });
    expect(messaging.sendEachForMulticast).not.toHaveBeenCalled();
  });

  it("sends RTL Hebrew webpush notification and prunes permanently invalid tokens", async () => {
    const store = mockStore([
      { uid: "tamara", tokens: ["tok-valid", "tok-unregistered", "tok-transient"] },
      { uid: "support", tokens: ["tok-invalid"] },
    ]);

    const sentMessages: MulticastMessage[] = [];
    const messaging: PushMessaging = {
      async sendEachForMulticast(message) {
        sentMessages.push(message);
        return {
          successCount: 1,
          failureCount: 3,
          responses: [
            { success: true, messageId: "m-1" },
            { success: false, error: { code: "messaging/registration-token-not-registered", message: "gone" } as never },
            { success: false, error: { code: "messaging/internal-error", message: "retry later" } as never },
            { success: false, error: { code: "messaging/invalid-registration-token", message: "bad" } as never },
          ],
        } as BatchResponse;
      },
    };

    const res = await sendPushToStaff(
      {
        title: "פנייה חדשה מהאתר",
        body: "מגש הגשה · כחול ים",
        url: "/admin/inquiries",
        inquiryCode: "TM-4K7Q",
        tag: "inquiry-TM-4K7Q",
      },
      { store, messaging, demoMode: false, siteUrl: "https://tamara-design.biz" },
    );

    expect(res).toEqual({ attempted: 4, sent: 1, failed: 3, pruned: 2 });
    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0]?.tokens).toEqual(["tok-valid", "tok-unregistered", "tok-transient", "tok-invalid"]);
    expect(sentMessages[0]?.webpush?.notification?.dir).toBe("rtl");
    expect(sentMessages[0]?.webpush?.notification?.lang).toBe("he");
    // FCM refuses a relative link; the service worker reads the relative path from `data.url`.
    expect(sentMessages[0]?.webpush?.fcmOptions?.link).toBe("https://tamara-design.biz/admin/inquiries");
    expect(sentMessages[0]?.webpush?.notification?.title).toBe("פנייה חדשה מהאתר");
    expect(sentMessages[0]?.webpush?.notification?.tag).toBe("inquiry-TM-4K7Q");
    expect(sentMessages[0]?.data).toEqual({
      url: "/admin/inquiries",
      inquiryCode: "TM-4K7Q",
      tag: "inquiry-TM-4K7Q",
    });

    // Only permanently invalid tokens are pruned; transient error token is preserved.
    expect(store.pruned).toEqual([
      { uid: "tamara", tokens: ["tok-unregistered"] },
      { uid: "support", tokens: ["tok-invalid"] },
    ]);
  });

  it("chunks sends over 500 tokens per FCM multicast limit", async () => {
    const tokens = Array.from({ length: 505 }, (_, i) => `tok-${i}`);
    const store = mockStore([{ uid: "tamara", tokens }]);
    const chunkSizes: number[] = [];

    const messaging: PushMessaging = {
      async sendEachForMulticast(message) {
        chunkSizes.push(message.tokens.length);
        return {
          successCount: message.tokens.length,
          failureCount: 0,
          responses: message.tokens.map((_, i) => ({ success: true, messageId: `m-${i}` })),
        } as BatchResponse;
      },
    };

    const res = await sendPushToStaff(
      { title: "סיכום בוקר", body: "3 פניות ממתינות", url: "/admin" },
      { store, messaging, demoMode: false },
    );

    expect(chunkSizes).toEqual([500, 5]);
    expect(res).toEqual({ attempted: 505, sent: 505, failed: 0, pruned: 0 });
  });

  it("handles multicast batch failure without throwing", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = mockStore([{ uid: "tamara", tokens: ["tok-1", "tok-2"] }]);
    const messaging: PushMessaging = {
      async sendEachForMulticast() {
        throw new Error("network down");
      },
    };

    const res = await sendPushToStaff(
      { title: "פנייה חדשה", body: "טקסט רגיש של לקוח", url: "/admin/inquiries" },
      { store, messaging, demoMode: false },
    );

    expect(res).toEqual({ attempted: 2, sent: 0, failed: 2, pruned: 0 });
    expect(errSpy).toHaveBeenCalledTimes(1);
    const logged = errSpy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("tok-1");
    expect(logged).not.toContain("לקוח");
    errSpy.mockRestore();
  });

  it("recognizes permanent invalid token error codes", () => {
    expect(isInvalidTokenErrorCode("messaging/registration-token-not-registered")).toBe(true);
    expect(isInvalidTokenErrorCode("messaging/invalid-registration-token")).toBe(true);
    expect(isInvalidTokenErrorCode("messaging/mismatched-credential")).toBe(true);
    expect(isInvalidTokenErrorCode("messaging/internal-error")).toBe(false);
    expect(isInvalidTokenErrorCode(undefined)).toBe(false);
  });

  it("trims tokens on addStaffPushToken and removeStaffPushToken", async () => {
    const store = mockStore();
    await addStaffPushToken("u1", "  tok-abc-12345  ", store);
    await removeStaffPushToken("u1", "  tok-abc-12345  ", store);
    expect(store.added).toEqual([{ uid: "u1", token: "tok-abc-12345" }]);
    expect(store.removed).toEqual([{ uid: "u1", token: "tok-abc-12345" }]);
  });

  it("builds an absolute HTTPS link for FCM, and none without an HTTPS origin", () => {
    expect(absolutePushLink("/admin/inquiries", "https://tamara-design.biz")).toBe("https://tamara-design.biz/admin/inquiries");
    expect(absolutePushLink("/admin", "http://localhost:3000")).toBeUndefined();
    expect(absolutePushLink("/admin", "not a url")).toBeUndefined();
  });

  it("leaves fcmOptions out when the site has no HTTPS origin", async () => {
    const store = mockStore([{ uid: "tamara", tokens: ["tok-1"] }]);
    const sent: MulticastMessage[] = [];
    const messaging: PushMessaging = {
      async sendEachForMulticast(message) {
        sent.push(message);
        return { successCount: 1, failureCount: 0, responses: [{ success: true, messageId: "m" }] } as BatchResponse;
      },
    };
    await sendPushToStaff({ title: "t", body: "b", url: "/admin" }, { store, messaging, demoMode: false, siteUrl: "http://localhost:3000" });
    expect(sent[0]?.webpush?.fcmOptions).toBeUndefined();
    expect(sent[0]?.data).toEqual({ url: "/admin" });
  });

  it("sends a test push to one staff member's devices only", async () => {
    const store = mockStore([
      { uid: "tamara", tokens: ["tok-phone", "tok-shared"] },
      { uid: "support", tokens: ["tok-other", "tok-shared"] },
    ]);
    const sent: MulticastMessage[] = [];
    const messaging: PushMessaging = {
      async sendEachForMulticast(message) {
        sent.push(message);
        return {
          successCount: 1,
          failureCount: 1,
          responses: [
            { success: true, messageId: "m" },
            { success: false, error: { code: "messaging/registration-token-not-registered", message: "gone" } as never },
          ],
        } as BatchResponse;
      },
    };
    const res = await sendPushToStaffMember("tamara", { title: "בדיקה", body: "b", url: "/admin/settings" }, { store, messaging, demoMode: false });
    expect(sent[0]?.tokens).toEqual(["tok-phone", "tok-shared"]);
    expect(res).toEqual({ attempted: 2, sent: 1, failed: 1, pruned: 1 });
    // Only the member's own record is pruned, even for a token another record shares.
    expect(store.pruned).toEqual([{ uid: "tamara", tokens: ["tok-shared"] }]);

    const none = await sendPushToStaffMember("nobody", { title: "בדיקה", body: "b", url: "/admin" }, { store, messaging, demoMode: false });
    expect(none.skipped).toBe("no_tokens");
  });
});
