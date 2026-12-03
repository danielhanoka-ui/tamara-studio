import { describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/core/defaults";
import { DEV_TASK_SECRET, DEV_TASK_SECRET_HEADER } from "@/core/tasks/auth";
import type { Inquiry, Order, Settings } from "@/core/schemas";
import { handleDigestTask, runDigest, type DigestStore } from "./digest";

// Wednesday 2026-01-14 08:30 IST (06:30 UTC)
const MORNING = new Date("2026-01-14T06:30:00.000Z");
// Saturday 2026-01-17 08:30 IST (06:30 UTC)
const SHABBAT_MORNING = new Date("2026-01-17T06:30:00.000Z");

function makeInquiry(id: string, status: Inquiry["status"]): Inquiry {
  return {
    id,
    code: "TM-4K7Q",
    status,
    source: "custom",
    items: [{ productName: "מגש", choices: {}, qty: 1 }],
    createdAt: "2026-01-13T10:00:00.000Z",
    updatedAt: "2026-01-13T10:00:00.000Z",
  };
}

function makeOrder(overrides: Partial<Order> & { id: string }): Order {
  return {
    token: "ord-token-12345678901234567890",
    customerId: "cust-1",
    items: [{ productName: "מגש", choices: {}, qty: 1 }],
    agreedPrice: 200,
    stage: "in_production",
    payment: { status: "paid", amountPaid: 200 },
    fulfiller: "tamara",
    delivery: { mode: "shipping" },
    printful: { state: "none" },
    createdAt: "2026-01-10T10:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
    ...overrides,
  };
}

function fakeStore(opts: {
  settings?: Partial<Settings>;
  inquiries?: Inquiry[];
  orders?: Order[];
}): DigestStore {
  const settings: Settings = { ...defaultSettings, ...opts.settings };
  return {
    async getSettings() {
      return settings;
    },
    async listOpenInquiries() {
      return opts.inquiries ?? [];
    },
    async listActiveOrders() {
      return opts.orders ?? [];
    },
  };
}

describe("runDigest", () => {
  it("skips on Shabbat when shabbatMode is enabled", async () => {
    const store = fakeStore({ settings: { shabbatMode: true } });
    const onNotify = vi.fn();

    const res = await runDigest({ store, now: SHABBAT_MORNING, onNotify });
    expect(res).toEqual({
      ok: true,
      skipped: true,
      reason: "shabbat",
      date: "2026-01-17",
      notified: false,
      summary: null,
    });
    expect(onNotify).not.toHaveBeenCalled();
  });

  it("summarizes pending inquiries, active orders by stage, and upcoming deliveries sorted by date", async () => {
    const store = fakeStore({
      inquiries: [
        makeInquiry("inq-1", "new"),
        makeInquiry("inq-2", "new"),
        makeInquiry("inq-3", "in_talk"),
        makeInquiry("inq-4", "quoted"),
        makeInquiry("inq-closed", "won"),
      ],
      orders: [
        makeOrder({ id: "ord-1", stage: "awaiting_design_approval", dueDate: "2026-01-18" }),
        makeOrder({ id: "ord-2", stage: "awaiting_payment" }),
        makeOrder({ id: "ord-3", stage: "in_production", dueDate: "2026-01-15" }),
        makeOrder({ id: "ord-4", stage: "ready", delivery: { mode: "pickup", at: "2026-01-16T09:00:00.000Z" } }),
        makeOrder({ id: "ord-far", stage: "in_production", dueDate: "2026-02-10" }),
      ],
    });
    const onNotify = vi.fn();

    const res = await runDigest({ store, now: MORNING, onNotify });
    expect(res.skipped).toBe(false);
    expect(res.notified).toBe(true);
    expect(onNotify).toHaveBeenCalledTimes(1);

    if (!res.skipped) {
      expect(res.summary.title).toBe("בוקר טוב תמרה");
      expect(res.summary.date).toBe("2026-01-14");
      expect(res.summary.pendingInquiries).toEqual({ newCount: 2, openCount: 4 });
      expect(res.summary.orders).toEqual({
        awaitingDesignApproval: 1,
        awaitingPayment: 1,
        inProduction: 2,
        ready: 1,
        totalActive: 5,
      });
      expect(res.summary.upcomingDeliveries.count).toBe(3);
      expect(res.summary.upcomingDeliveries.items).toEqual([
        { orderId: "ord-3", stage: "in_production", dueDate: "2026-01-15", deliveryMode: "shipping" },
        { orderId: "ord-4", stage: "ready", dueDate: "2026-01-16", deliveryMode: "pickup" },
        { orderId: "ord-1", stage: "awaiting_design_approval", dueDate: "2026-01-18", deliveryMode: "shipping" },
      ]);
    }
  });

  it("does not invoke onNotify when email and push notifications are both disabled", async () => {
    const store = fakeStore({
      settings: {
        notifications: { ...defaultSettings.notifications, email: false, push: false },
      },
    });
    const onNotify = vi.fn();

    const res = await runDigest({ store, now: MORNING, onNotify });
    expect(res.skipped).toBe(false);
    expect(res.notified).toBe(false);
    expect(onNotify).not.toHaveBeenCalled();
  });
});

describe("handleDigestTask", () => {
  const devAuth = { config: { devMode: true } };

  it("rejects unauthorized requests with 401", async () => {
    const req = new Request("http://localhost/api/tasks/digest", { method: "POST" });
    const res = await handleDigestTask(req, { auth: devAuth, store: fakeStore({}), now: MORNING });
    expect(res.status).toBe(401);
  });

  it("returns 200 with digest summary and cache-control: no-store", async () => {
    const req = new Request("http://localhost/api/tasks/digest", {
      method: "POST",
      headers: { [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET },
    });
    const res = await handleDigestTask(req, { auth: devAuth, store: fakeStore({}), now: MORNING });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.summary.title).toBe("בוקר טוב תמרה");
  });
});
