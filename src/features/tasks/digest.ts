import "server-only";
import { NextResponse } from "next/server";
import { db } from "@/core/firebase/admin";
import { defaultSettings } from "@/core/defaults";
import { collections, Inquiry, Order, Settings, type InquiryStatus, type OrderStage } from "@/core/schemas";
import { requireTaskCaller, type OidcVerifier, type TaskAuthConfig } from "@/core/tasks/auth";
import { checkQuietTime } from "./quiet-hours";
import { daysBetweenYmd, extractOrderTargetDate } from "./reminders";

const OPEN_INQUIRY_STATUSES: ReadonlySet<InquiryStatus> = new Set(["new", "in_talk", "quoted"]);
const ACTIVE_ORDER_STAGES: ReadonlySet<OrderStage> = new Set([
  "awaiting_design_approval",
  "awaiting_payment",
  "in_production",
  "ready",
]);

const DEFAULT_UPCOMING_WINDOW_DAYS = 7;

export interface DigestStore {
  getSettings(): Promise<Settings>;
  listOpenInquiries(): Promise<Inquiry[]>;
  listActiveOrders(): Promise<Order[]>;
}

export type UpcomingDeliveryItem = {
  orderId: string;
  stage: OrderStage;
  dueDate: string;
  deliveryMode: "pickup" | "shipping";
};

export type DigestSummary = {
  title: "בוקר טוב תמרה";
  date: string;
  pendingInquiries: {
    newCount: number;
    openCount: number;
  };
  orders: {
    awaitingDesignApproval: number;
    awaitingPayment: number;
    inProduction: number;
    ready: number;
    totalActive: number;
  };
  upcomingDeliveries: {
    count: number;
    windowDays: number;
    items: UpcomingDeliveryItem[];
  };
};

export type DigestResult =
  | {
      ok: true;
      skipped: true;
      reason: "shabbat" | "quiet_hours";
      date: string;
      notified: false;
      summary: null;
    }
  | {
      ok: true;
      skipped: false;
      date: string;
      notified: boolean;
      summary: DigestSummary;
    };

export type DigestNotifyCallback = (summary: DigestSummary, settings: Settings) => Promise<void> | void;

export function firestoreDigestStore(): DigestStore {
  return {
    async getSettings() {
      const doc = await db().collection(collections.settings).doc("main").get();
      if (!doc.exists) return defaultSettings;
      const parsed = Settings.safeParse(doc.data());
      return parsed.success ? parsed.data : defaultSettings;
    },
    async listOpenInquiries() {
      const snap = await db()
        .collection(collections.inquiries)
        .where("status", "in", [...OPEN_INQUIRY_STATUSES])
        .get();
      const out: Inquiry[] = [];
      for (const d of snap.docs) {
        const parsed = Inquiry.safeParse({ id: d.id, ...d.data() });
        if (parsed.success) out.push(parsed.data);
      }
      return out;
    },
    async listActiveOrders() {
      const snap = await db()
        .collection(collections.orders)
        .where("stage", "in", [...ACTIVE_ORDER_STAGES])
        .get();
      const out: Order[] = [];
      for (const d of snap.docs) {
        const parsed = Order.safeParse({ id: d.id, ...d.data() });
        if (parsed.success) out.push(parsed.data);
      }
      return out;
    },
  };
}

/**
 * Builds the daily "בוקר טוב תמרה" morning summary (docs/05 A6) of pending inquiries,
 * orders in progress, and upcoming deliveries. Respects quiet hours & Shabbat mode.
 * Contains no customer PII.
 */
export async function runDigest(
  deps: {
    store?: DigestStore;
    now?: Date;
    upcomingWindowDays?: number;
    onNotify?: DigestNotifyCallback;
  } = {},
): Promise<DigestResult> {
  const store = deps.store ?? firestoreDigestStore();
  const now = deps.now ?? new Date();
  const windowDays = deps.upcomingWindowDays ?? DEFAULT_UPCOMING_WINDOW_DAYS;

  const settings = await store.getSettings();
  const quiet = checkQuietTime(settings, now);
  const todayYmd = quiet.clock.dateIso;

  if (quiet.quiet) {
    return {
      ok: true,
      skipped: true,
      reason: quiet.reason,
      date: todayYmd,
      notified: false,
      summary: null,
    };
  }

  const [inquiries, orders] = await Promise.all([store.listOpenInquiries(), store.listActiveOrders()]);

  let newCount = 0;
  let openCount = 0;
  for (const inq of inquiries) {
    if (!OPEN_INQUIRY_STATUSES.has(inq.status)) continue;
    openCount += 1;
    if (inq.status === "new") newCount += 1;
  }

  let awaitingDesignApproval = 0;
  let awaitingPayment = 0;
  let inProduction = 0;
  let ready = 0;
  const upcomingItems: UpcomingDeliveryItem[] = [];

  for (const order of orders) {
    if (!ACTIVE_ORDER_STAGES.has(order.stage)) continue;
    if (order.stage === "awaiting_design_approval") awaitingDesignApproval += 1;
    else if (order.stage === "awaiting_payment") awaitingPayment += 1;
    else if (order.stage === "in_production") inProduction += 1;
    else if (order.stage === "ready") ready += 1;

    const targetDate = extractOrderTargetDate(order);
    if (targetDate) {
      const diff = daysBetweenYmd(todayYmd, targetDate);
      if (diff !== null && diff <= windowDays) {
        upcomingItems.push({
          orderId: order.id,
          stage: order.stage,
          dueDate: targetDate,
          deliveryMode: order.delivery.mode,
        });
      }
    }
  }

  upcomingItems.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const summary: DigestSummary = {
    title: "בוקר טוב תמרה",
    date: todayYmd,
    pendingInquiries: {
      newCount,
      openCount,
    },
    orders: {
      awaitingDesignApproval,
      awaitingPayment,
      inProduction,
      ready,
      totalActive: awaitingDesignApproval + awaitingPayment + inProduction + ready,
    },
    upcomingDeliveries: {
      count: upcomingItems.length,
      windowDays,
      items: upcomingItems,
    },
  };

  let notified = false;
  if (deps.onNotify && (settings.notifications.email || settings.notifications.push)) {
    await deps.onNotify(summary, settings);
    notified = true;
  }

  return {
    ok: true,
    skipped: false,
    date: todayYmd,
    notified,
    summary,
  };
}

export async function handleDigestTask(
  request: Request,
  deps: {
    auth?: { verifier?: OidcVerifier; config?: TaskAuthConfig };
    store?: DigestStore;
    now?: Date;
    upcomingWindowDays?: number;
    onNotify?: DigestNotifyCallback;
  } = {},
): Promise<Response> {
  const denied = await requireTaskCaller(request, deps.auth);
  if (denied) return denied;

  try {
    const result = await runDigest({
      store: deps.store,
      now: deps.now,
      upcomingWindowDays: deps.upcomingWindowDays,
      onNotify: deps.onNotify,
    });
    return NextResponse.json(result, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[tasks/digest] failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
