import "server-only";
import { NextResponse } from "next/server";
import { db } from "@/core/firebase/admin";
import { defaultSettings } from "@/core/defaults";
import { collections, Inquiry, Order, Settings, type OrderStage } from "@/core/schemas";
import { requireTaskCaller, type OidcVerifier, type TaskAuthConfig } from "@/core/tasks/auth";
import { checkQuietTime, israelDateString } from "./quiet-hours";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const REMINDER_COOLDOWN_MS = 24 * HOUR_MS;

const ACTIVE_ORDER_STAGES: ReadonlySet<OrderStage> = new Set([
  "awaiting_design_approval",
  "awaiting_payment",
  "in_production",
  "ready",
]);

export type ReminderKind = "unanswered_inquiry" | "design_approval" | "approaching_delivery";

export type ReminderMetadata = {
  lastReminderAt?: string;
  lastReminderKind?: ReminderKind;
};

export type InquiryWithMeta = Inquiry & { _reminder?: ReminderMetadata };
export type OrderWithMeta = Order & { _reminder?: ReminderMetadata };

export interface RemindersStore {
  getSettings(): Promise<Settings>;
  listNewInquiries(): Promise<InquiryWithMeta[]>;
  listActiveOrders(): Promise<OrderWithMeta[]>;
  recordInquiryReminder(inquiryId: string, kind: ReminderKind, atIso: string): Promise<void>;
  recordOrderReminder(orderId: string, kind: ReminderKind, atIso: string): Promise<void>;
}

export type RemindersSummary = {
  ok: true;
  skipped: boolean;
  reason?: "shabbat" | "quiet_hours";
  counts: {
    unansweredInquiries: number;
    awaitingDesignApproval: number;
    approachingDelivery: number;
  };
  reminded: {
    inquiryIds: string[];
    approvalOrderIds: string[];
    deliveryOrderIds: string[];
  };
};

export type RemindersNotifyCallback = (summary: RemindersSummary, settings: Settings) => Promise<void> | void;

function parseYmdUtcMs(ymd: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function daysBetweenYmd(fromYmd: string, toYmd: string): number | null {
  const a = parseYmdUtcMs(fromYmd);
  const b = parseYmdUtcMs(toYmd);
  if (a === null || b === null) return null;
  return Math.round((b - a) / DAY_MS);
}

export function extractOrderTargetDate(order: Pick<Order, "dueDate" | "delivery">): string | null {
  if (order.dueDate) return order.dueDate;
  if (order.delivery.mode === "pickup" && order.delivery.at) {
    const d = new Date(order.delivery.at);
    if (!Number.isNaN(d.getTime())) return israelDateString(d);
  }
  return null;
}

function wasRecentlyReminded(meta: ReminderMetadata | undefined, kind: ReminderKind, nowMs: number): boolean {
  if (!meta?.lastReminderAt || meta.lastReminderKind !== kind) return false;
  const lastMs = Date.parse(meta.lastReminderAt);
  if (Number.isNaN(lastMs)) return false;
  return nowMs - lastMs < REMINDER_COOLDOWN_MS;
}

function extractMeta(raw: Record<string, unknown> | undefined): ReminderMetadata | undefined {
  if (!raw) return undefined;
  const lastReminderAt = typeof raw.lastReminderAt === "string" ? raw.lastReminderAt : undefined;
  const lastReminderKind =
    raw.lastReminderKind === "unanswered_inquiry" ||
    raw.lastReminderKind === "design_approval" ||
    raw.lastReminderKind === "approaching_delivery"
      ? raw.lastReminderKind
      : undefined;
  if (!lastReminderAt && !lastReminderKind) return undefined;
  return { lastReminderAt, lastReminderKind };
}

export function firestoreRemindersStore(): RemindersStore {
  return {
    async getSettings() {
      const doc = await db().collection(collections.settings).doc("main").get();
      if (!doc.exists) return defaultSettings;
      const parsed = Settings.safeParse(doc.data());
      return parsed.success ? parsed.data : defaultSettings;
    },
    async listNewInquiries() {
      const snap = await db().collection(collections.inquiries).where("status", "==", "new").get();
      const out: InquiryWithMeta[] = [];
      for (const d of snap.docs) {
        const raw = d.data();
        const parsed = Inquiry.safeParse({ id: d.id, ...raw });
        if (parsed.success) out.push({ ...parsed.data, _reminder: extractMeta(raw) });
      }
      return out;
    },
    async listActiveOrders() {
      const snap = await db()
        .collection(collections.orders)
        .where("stage", "in", [...ACTIVE_ORDER_STAGES])
        .get();
      const out: OrderWithMeta[] = [];
      for (const d of snap.docs) {
        const raw = d.data();
        const parsed = Order.safeParse({ id: d.id, ...raw });
        if (parsed.success) out.push({ ...parsed.data, _reminder: extractMeta(raw) });
      }
      return out;
    },
    async recordInquiryReminder(inquiryId, kind, atIso) {
      await db()
        .collection(collections.inquiries)
        .doc(inquiryId)
        .update({ lastReminderAt: atIso, lastReminderKind: kind });
    },
    async recordOrderReminder(orderId, kind, atIso) {
      await db()
        .collection(collections.orders)
        .doc(orderId)
        .update({ lastReminderAt: atIso, lastReminderKind: kind });
    },
  };
}

/**
 * Finds inquiries waiting for reply past `unansweredHours`, orders awaiting design approval
 * past `approvalDays`, and active orders approaching delivery within `deliveryDays`.
 * Respects quiet hours and Shabbat mode; records non-PII reminder metadata to prevent duplicates.
 */
export async function runReminders(
  deps: {
    store?: RemindersStore;
    now?: Date;
    onNotify?: RemindersNotifyCallback;
  } = {},
): Promise<RemindersSummary> {
  const store = deps.store ?? firestoreRemindersStore();
  const now = deps.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const settings = await store.getSettings();
  const quiet = checkQuietTime(settings, now);
  if (quiet.quiet) {
    return {
      ok: true,
      skipped: true,
      reason: quiet.reason,
      counts: { unansweredInquiries: 0, awaitingDesignApproval: 0, approachingDelivery: 0 },
      reminded: { inquiryIds: [], approvalOrderIds: [], deliveryOrderIds: [] },
    };
  }

  const [inquiries, orders] = await Promise.all([store.listNewInquiries(), store.listActiveOrders()]);

  const unansweredThresholdMs = settings.reminders.unansweredHours * HOUR_MS;
  const approvalThresholdMs = settings.reminders.approvalDays * DAY_MS;
  const deliveryWindowDays = settings.reminders.deliveryDays;
  const todayYmd = quiet.clock.dateIso;

  const inquiryIds: string[] = [];
  for (const inq of inquiries) {
    if (inq.status !== "new" || inq.firstReplyAt) continue;
    const createdMs = Date.parse(inq.createdAt);
    if (Number.isNaN(createdMs) || nowMs - createdMs < unansweredThresholdMs) continue;
    if (wasRecentlyReminded(inq._reminder, "unanswered_inquiry", nowMs)) continue;
    await store.recordInquiryReminder(inq.id, "unanswered_inquiry", nowIso);
    inquiryIds.push(inq.id);
  }

  const approvalOrderIds: string[] = [];
  const deliveryOrderIds: string[] = [];

  for (const order of orders) {
    if (!ACTIVE_ORDER_STAGES.has(order.stage)) continue;

    if (order.stage === "awaiting_design_approval" && !order.designApproval) {
      const refMs = Date.parse(order.updatedAt || order.createdAt);
      if (
        !Number.isNaN(refMs) &&
        nowMs - refMs >= approvalThresholdMs &&
        !wasRecentlyReminded(order._reminder, "design_approval", nowMs)
      ) {
        await store.recordOrderReminder(order.id, "design_approval", nowIso);
        approvalOrderIds.push(order.id);
      }
    }

    const targetDate = extractOrderTargetDate(order);
    if (targetDate) {
      const diffDays = daysBetweenYmd(todayYmd, targetDate);
      if (
        diffDays !== null &&
        diffDays <= deliveryWindowDays &&
        !wasRecentlyReminded(order._reminder, "approaching_delivery", nowMs)
      ) {
        await store.recordOrderReminder(order.id, "approaching_delivery", nowIso);
        deliveryOrderIds.push(order.id);
      }
    }
  }

  const summary: RemindersSummary = {
    ok: true,
    skipped: false,
    counts: {
      unansweredInquiries: inquiryIds.length,
      awaitingDesignApproval: approvalOrderIds.length,
      approachingDelivery: deliveryOrderIds.length,
    },
    reminded: {
      inquiryIds,
      approvalOrderIds,
      deliveryOrderIds,
    },
  };

  const totalDue = inquiryIds.length + approvalOrderIds.length + deliveryOrderIds.length;
  if (totalDue > 0 && deps.onNotify && (settings.notifications.push || settings.notifications.email)) {
    await deps.onNotify(summary, settings);
  }

  return summary;
}

export async function handleRemindersTask(
  request: Request,
  deps: {
    auth?: { verifier?: OidcVerifier; config?: TaskAuthConfig };
    store?: RemindersStore;
    now?: Date;
    onNotify?: RemindersNotifyCallback;
  } = {},
): Promise<Response> {
  const denied = await requireTaskCaller(request, deps.auth);
  if (denied) return denied;

  try {
    const result = await runReminders({
      store: deps.store,
      now: deps.now,
      onNotify: deps.onNotify,
    });
    return NextResponse.json(result, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[tasks/reminders] failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
