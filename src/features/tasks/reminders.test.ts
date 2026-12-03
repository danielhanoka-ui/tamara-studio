import { describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/core/defaults";
import { DEV_TASK_SECRET, DEV_TASK_SECRET_HEADER } from "@/core/tasks/auth";
import type { Settings } from "@/core/schemas";
import {
  handleRemindersTask,
  runReminders,
  type InquiryWithMeta,
  type OrderWithMeta,
  type RemindersStore,
} from "./reminders";

// Wednesday 2026-01-14 12:00 IST (10:00 UTC) -> daytime, not Shabbat
const DAYTIME = new Date("2026-01-14T10:00:00.000Z");
// Wednesday 2026-01-14 23:00 IST (21:00 UTC) -> quiet hours
const NIGHTTIME = new Date("2026-01-14T21:00:00.000Z");

function makeInquiry(overrides: Partial<InquiryWithMeta> & { id: string }): InquiryWithMeta {
  return {
    code: "TM-4K7Q",
    status: "new",
    source: "custom",
    items: [{ productName: "מגש", choices: {}, qty: 1 }],
    createdAt: "2026-01-14T04:00:00.000Z", // 6 hours before DAYTIME
    updatedAt: "2026-01-14T04:00:00.000Z",
    ...overrides,
  };
}

function makeOrder(overrides: Partial<OrderWithMeta> & { id: string }): OrderWithMeta {
  return {
    token: "ord-token-12345678901234567890",
    customerId: "cust-1",
    items: [{ productName: "מגש", choices: {}, qty: 1 }],
    agreedPrice: 250,
    stage: "in_production",
    payment: { status: "paid", amountPaid: 250 },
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
  inquiries?: InquiryWithMeta[];
  orders?: OrderWithMeta[];
}): RemindersStore & { recordedInquiries: string[]; recordedOrders: Array<[string, string]> } {
  const recordedInquiries: string[] = [];
  const recordedOrders: Array<[string, string]> = [];
  const settings: Settings = { ...defaultSettings, ...opts.settings };
  return {
    recordedInquiries,
    recordedOrders,
    async getSettings() {
      return settings;
    },
    async listNewInquiries() {
      return opts.inquiries ?? [];
    },
    async listActiveOrders() {
      return opts.orders ?? [];
    },
    async recordInquiryReminder(id) {
      recordedInquiries.push(id);
    },
    async recordOrderReminder(id, kind) {
      recordedOrders.push([id, kind]);
    },
  };
}

describe("runReminders", () => {
  it("skips completely during quiet hours without recording or notifying", async () => {
    const store = fakeStore({
      inquiries: [makeInquiry({ id: "inq-old" })],
    });
    const onNotify = vi.fn();

    const res = await runReminders({ store, now: NIGHTTIME, onNotify });
    expect(res).toEqual({
      ok: true,
      skipped: true,
      reason: "quiet_hours",
      counts: { unansweredInquiries: 0, awaitingDesignApproval: 0, approachingDelivery: 0 },
      reminded: { inquiryIds: [], approvalOrderIds: [], deliveryOrderIds: [] },
    });
    expect(store.recordedInquiries).toEqual([]);
    expect(onNotify).not.toHaveBeenCalled();
  });

  it("finds overdue unanswered inquiries, design approvals, and approaching deliveries", async () => {
    const store = fakeStore({
      inquiries: [
        makeInquiry({ id: "inq-due", createdAt: "2026-01-14T04:00:00.000Z" }), // 6h old (>= 4h)
        makeInquiry({ id: "inq-fresh", createdAt: "2026-01-14T08:30:00.000Z" }), // 1.5h old
        makeInquiry({ id: "inq-replied", firstReplyAt: "2026-01-14T05:00:00.000Z" }),
        makeInquiry({
          id: "inq-already-reminded",
          _reminder: { lastReminderAt: "2026-01-14T09:00:00.000Z", lastReminderKind: "unanswered_inquiry" },
        }),
      ],
      orders: [
        makeOrder({
          id: "ord-approval-due",
          stage: "awaiting_design_approval",
          updatedAt: "2026-01-11T10:00:00.000Z", // 3 days old (>= 2d)
        }),
        makeOrder({
          id: "ord-approval-fresh",
          stage: "awaiting_design_approval",
          updatedAt: "2026-01-13T20:00:00.000Z", // < 2d
        }),
        makeOrder({
          id: "ord-delivery-soon",
          stage: "ready",
          dueDate: "2026-01-16", // 2 days from 2026-01-14
        }),
        makeOrder({
          id: "ord-pickup-tomorrow",
          stage: "in_production",
          delivery: { mode: "pickup", at: "2026-01-15T12:00:00.000Z" },
        }),
        makeOrder({
          id: "ord-delivery-far",
          stage: "in_production",
          dueDate: "2026-01-25",
        }),
        makeOrder({
          id: "ord-delivered",
          stage: "delivered",
          dueDate: "2026-01-15",
        }),
      ],
    });
    const onNotify = vi.fn();

    const res = await runReminders({ store, now: DAYTIME, onNotify });
    expect(res.skipped).toBe(false);
    expect(res.counts).toEqual({
      unansweredInquiries: 1,
      awaitingDesignApproval: 1,
      approachingDelivery: 2,
    });
    expect(res.reminded).toEqual({
      inquiryIds: ["inq-due"],
      approvalOrderIds: ["ord-approval-due"],
      deliveryOrderIds: ["ord-delivery-soon", "ord-pickup-tomorrow"],
    });
    expect(store.recordedInquiries).toEqual(["inq-due"]);
    expect(store.recordedOrders).toEqual([
      ["ord-approval-due", "design_approval"],
      ["ord-delivery-soon", "approaching_delivery"],
      ["ord-pickup-tomorrow", "approaching_delivery"],
    ]);
    expect(onNotify).toHaveBeenCalledTimes(1);
  });

  it("does not invoke onNotify when nothing is due", async () => {
    const store = fakeStore({});
    const onNotify = vi.fn();
    const res = await runReminders({ store, now: DAYTIME, onNotify });
    expect(res.counts).toEqual({ unansweredInquiries: 0, awaitingDesignApproval: 0, approachingDelivery: 0 });
    expect(onNotify).not.toHaveBeenCalled();
  });
});

describe("handleRemindersTask", () => {
  const devAuth = { config: { devMode: true } };

  it("rejects unauthorized requests with 401 and no-store", async () => {
    const req = new Request("http://localhost/api/tasks/reminders", { method: "POST" });
    const res = await handleRemindersTask(req, { auth: devAuth, store: fakeStore({}), now: DAYTIME });
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("returns 200 JSON with cache-control: no-store for authorized callers", async () => {
    const req = new Request("http://localhost/api/tasks/reminders", {
      method: "POST",
      headers: { [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET },
    });
    const res = await handleRemindersTask(req, { auth: devAuth, store: fakeStore({}), now: DAYTIME });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.skipped).toBe(false);
  });
});
