import { describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/core/defaults";
import type { Settings } from "@/core/schemas";
import { checkQuietWindow, handleNotifyTask, notifyAdmin } from "./notify";

function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    ...defaultSettings,
    ...overrides,
    notifications: {
      ...defaultSettings.notifications,
      ...(overrides.notifications ?? {}),
    },
  };
}

describe("notifications/notify quiet window", () => {
  it("respects overnight quiet hours in Asia/Jerusalem", () => {
    const settings = makeSettings({
      shabbatMode: false,
      notifications: { push: true, email: true, quietFrom: "21:00", quietTo: "08:00" },
    });

    // Wednesday 2026-06-10 in summer (IDT = UTC+3)
    // 22:30 IDT = 19:30 UTC -> quiet
    expect(checkQuietWindow(settings, new Date("2026-06-10T19:30:00Z"))).toEqual({ quiet: true, reason: "quiet_hours" });
    // 07:15 IDT = 04:15 UTC -> quiet
    expect(checkQuietWindow(settings, new Date("2026-06-10T04:15:00Z"))).toEqual({ quiet: true, reason: "quiet_hours" });
    // 10:00 IDT = 07:00 UTC -> active
    expect(checkQuietWindow(settings, new Date("2026-06-10T07:00:00Z"))).toEqual({ quiet: false });
    // 20:59 IDT = 17:59 UTC -> active
    expect(checkQuietWindow(settings, new Date("2026-06-10T17:59:00Z"))).toEqual({ quiet: false });
  });

  it("respects Shabbat mode when enabled", () => {
    const settings = makeSettings({
      shabbatMode: true,
      notifications: { push: true, email: true, quietFrom: "22:00", quietTo: "07:00" },
    });

    // Saturday 2026-06-13 12:00 IDT (09:00 UTC) -> shabbat
    expect(checkQuietWindow(settings, new Date("2026-06-13T09:00:00Z"))).toEqual({ quiet: true, reason: "shabbat" });
    // Saturday 2026-06-13 20:30 IDT (17:30 UTC) -> after Shabbat, before 22:00 quiet hours
    expect(checkQuietWindow(settings, new Date("2026-06-13T17:30:00Z"))).toEqual({ quiet: false });
  });
});

describe("notifications/notifyAdmin", () => {
  // Wednesday 2026-06-10 11:00 IDT (08:00 UTC) -> outside quiet hours
  const activeNow = () => new Date("2026-06-10T08:00:00Z");

  it("suppresses both push and email during quiet hours", async () => {
    const sendPush = vi.fn();
    const sendEmail = vi.fn();

    const res = await notifyAdmin(
      { kind: "new_inquiry", title: "פנייה חדשה", body: "מגש", url: "/admin/inquiries" },
      {
        getSettings: async () => makeSettings({ shabbatMode: false }),
        now: () => new Date("2026-06-10T20:00:00Z"), // 23:00 IDT
        sendPush,
        sendEmail,
      },
    );

    expect(res).toEqual({ ok: true, suppressed: "quiet_hours", push: null, email: null });
    expect(sendPush).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends push and skips Gmail fallback when push delivers to at least one device", async () => {
    const sendPush = vi.fn(async () => ({ attempted: 2, sent: 2, failed: 0, pruned: 0 }));
    const sendEmail = vi.fn();

    const res = await notifyAdmin(
      { kind: "new_inquiry", title: "פנייה חדשה", body: "מגש עגול", url: "/admin/inquiries", inquiryCode: "TM-4K7Q" },
      {
        getSettings: async () => makeSettings({ shabbatMode: false }),
        now: activeNow,
        sendPush,
        sendEmail,
        getAdminEmails: () => ["admin@tamara-design.biz"],
      },
    );

    expect(res.push).toEqual({ attempted: 2, sent: 2, failed: 0, pruned: 0 });
    expect(res.email).toBeNull();
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("falls back to Gmail when no push device receives the notification", async () => {
    const sendPush = vi.fn(async () => ({ attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "no_tokens" as const }));
    const sendEmail = vi.fn(async (_msg: { to: string; subject: string; text: string }) => ({ ok: true as const, messageId: "m-1" }));

    const res = await notifyAdmin(
      { kind: "new_inquiry", title: "פנייה חדשה", body: "מגש עגול", url: "/admin/inquiries", inquiryCode: "TM-4K7Q" },
      {
        getSettings: async () => makeSettings({ shabbatMode: false }),
        now: activeNow,
        sendPush,
        sendEmail,
        getAdminEmails: () => ["admin@tamara-design.biz"],
        siteUrl: "https://tamara-design.biz",
      },
    );

    expect(res.email).toEqual({ attempted: 1, sent: 1, failed: 0 });
    expect(sendEmail).toHaveBeenCalledWith({
      to: "admin@tamara-design.biz",
      subject: "פנייה חדשה",
      text: expect.stringContaining("TM-4K7Q"),
    });
    expect(sendEmail.mock.calls[0]?.[0]?.text).toContain("https://tamara-design.biz/admin/inquiries");
  });

  it("sends BOTH push and Gmail for morning digest", async () => {
    const sendPush = vi.fn(async () => ({ attempted: 1, sent: 1, failed: 0, pruned: 0 }));
    const sendEmail = vi.fn(async () => ({ ok: true as const, messageId: "digest-1" }));

    const res = await notifyAdmin(
      { kind: "digest", title: "בוקר טוב תמרה", body: "2 פניות ממתינות", url: "/admin" },
      {
        getSettings: async () => makeSettings({ shabbatMode: false }),
        now: activeNow,
        sendPush,
        sendEmail,
        getAdminEmails: () => ["admin@tamara-design.biz"],
      },
    );

    expect(res.push?.sent).toBe(1);
    expect(res.email).toEqual({ attempted: 1, sent: 1, failed: 0 });
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("reports not_configured gracefully when Gmail DWD is unconfigured", async () => {
    const sendPush = vi.fn(async () => ({ attempted: 0, sent: 0, failed: 0, pruned: 0, skipped: "no_tokens" as const }));
    const sendEmail = vi.fn(async () => ({ ok: false as const, reason: "not_configured" as const }));

    const res = await notifyAdmin(
      { kind: "reminder", title: "תזכורת", body: "פנייה ממתינה", url: "/admin/inquiries" },
      {
        getSettings: async () => makeSettings({ shabbatMode: false }),
        now: activeNow,
        sendPush,
        sendEmail,
        getAdminEmails: () => ["admin@tamara-design.biz"],
      },
    );

    expect(res.email).toEqual({ attempted: 1, sent: 0, failed: 0, skipped: "not_configured" });
  });
});

describe("POST /api/tasks/notify handler", () => {
  it("returns 401 when task caller is rejected", async () => {
    const req = new Request("https://tamara-design.biz/api/tasks/notify", { method: "POST" });
    const res = await handleNotifyTask(req, {
      requireCaller: async () => new Response(null, { status: 401 }),
    });
    expect(res.status).toBe(401);
  });

  it("returns 400 on invalid payload or non-relative URL", async () => {
    const req = new Request("https://tamara-design.biz/api/tasks/notify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: "new_inquiry",
        title: "פנייה",
        body: "תוכן",
        url: "https://evil.example/phish",
      }),
    });
    const res = await handleNotifyTask(req, {
      requireCaller: async () => null,
    });
    expect(res.status).toBe(400);
  });

  it("dispatches valid payload and returns 200 with no-store header", async () => {
    const notify = vi.fn(async () => ({
      ok: true as const,
      push: { attempted: 1, sent: 1, failed: 0, pruned: 0 },
      email: null,
    }));

    const req = new Request("https://tamara-design.biz/api/tasks/notify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: "new_inquiry",
        title: "פנייה חדשה",
        body: "מגש אפוקסי",
        url: "/admin/inquiries",
        inquiryCode: "TM-4K7Q",
      }),
    });

    const res = await handleNotifyTask(req, {
      requireCaller: async () => null,
      notify,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(notify).toHaveBeenCalledWith({
      kind: "new_inquiry",
      title: "פנייה חדשה",
      body: "מגש אפוקסי",
      url: "/admin/inquiries",
      inquiryCode: "TM-4K7Q",
    });
  });
});
