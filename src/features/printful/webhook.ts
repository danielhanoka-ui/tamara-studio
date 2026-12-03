import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/core/firebase/admin";
import { collections, type OrderStage } from "@/core/schemas";

export const PRINTFUL_EVENTS_COLLECTION = "printfulEvents";

export type SignatureCheckResult =
  | { ok: true }
  | { ok: false; reason: "unconfigured" | "missing_signature" | "invalid_signature" };

/**
 * Verifies the Printful webhook `X-PF-Signature` HMAC-SHA256 signature in constant time.
 */
export function verifyPrintfulSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  secret: string | undefined = process.env.PRINTFUL_WEBHOOK_SECRET,
): SignatureCheckResult {
  if (!secret?.trim() || secret.trim() === "REPLACE_ME") return { ok: false, reason: "unconfigured" };
  if (!signatureHeader) return { ok: false, reason: "missing_signature" };

  const normalized = signatureHeader.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) {
    return { ok: false, reason: "invalid_signature" };
  }

  const expectedHex = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const givenBuf = Buffer.from(normalized, "hex");

  if (expectedBuf.length !== givenBuf.length || !timingSafeEqual(expectedBuf, givenBuf)) {
    return { ok: false, reason: "invalid_signature" };
  }
  return { ok: true };
}

export const PrintfulWebhookPayload = z.object({
  id: z.union([z.string().min(1), z.number()]).optional(),
  type: z.string().min(1).max(80),
  created: z.number().optional(),
  retries: z.number().optional(),
  data: z
    .object({
      order: z
        .object({
          id: z.union([z.number(), z.string()]).optional(),
          external_id: z.string().min(1).max(128).optional(),
          status: z.string().optional(),
        })
        .optional(),
      shipment: z
        .object({
          tracking_number: z.string().max(80).optional(),
          tracking_url: z.string().url().optional(),
          carrier: z.string().max(80).optional(),
        })
        .optional(),
      reason: z.string().max(500).optional(),
    })
    .default({}),
});

export type PrintfulWebhookEvent = z.infer<typeof PrintfulWebhookPayload>;

export type OrderWebhookPatch = {
  printfulState?: "submitted" | "failed";
  printfulOrderId?: string;
  trackingUrl?: string;
  trackingNumber?: string;
  lastError?: string;
  nextStage?: OrderStage;
};

export type WebhookProcessOutcome =
  | { status: "processed"; eventId: string; orderId: string }
  | { status: "duplicate"; eventId: string }
  | { status: "ignored"; eventId: string }
  | { status: "order_not_found"; eventId: string };

/** Builds a deterministic, Firestore-safe document ID for deduplication in `printfulEvents`. */
export function derivePrintfulEventId(event: PrintfulWebhookEvent): string {
  if (event.id !== undefined) {
    const raw = String(event.id).replace(/[^a-zA-Z0-9._-]/g, "_");
    if (raw.length > 0 && raw.length <= 128) return raw;
  }
  const key = JSON.stringify({
    type: event.type,
    created: event.created ?? null,
    orderId: event.data.order?.id ?? null,
    externalId: event.data.order?.external_id ?? null,
    tracking: event.data.shipment?.tracking_number ?? null,
    reason: event.data.reason ?? null,
  });
  return createHash("sha256").update(key).digest("hex").slice(0, 40);
}

/** Maps a supported Printful webhook event to an order update patch, or null for unhandled event types. */
export function mapPrintfulEventToOrderPatch(event: PrintfulWebhookEvent): OrderWebhookPatch | null {
  const printfulOrderId =
    event.data.order?.id !== undefined ? String(event.data.order.id) : undefined;

  switch (event.type) {
    case "package_shipped":
      return {
        printfulState: "submitted",
        ...(printfulOrderId ? { printfulOrderId } : {}),
        ...(event.data.shipment?.tracking_url ? { trackingUrl: event.data.shipment.tracking_url } : {}),
        ...(event.data.shipment?.tracking_number ? { trackingNumber: event.data.shipment.tracking_number } : {}),
        nextStage: "delivered",
      };
    case "order_failed":
      return {
        printfulState: "failed",
        ...(printfulOrderId ? { printfulOrderId } : {}),
        lastError: event.data.reason?.trim() || "Printful order failed",
      };
    case "order_put_hold":
      return {
        printfulState: "failed",
        ...(printfulOrderId ? { printfulOrderId } : {}),
        lastError: event.data.reason?.trim()
          ? `on_hold: ${event.data.reason.trim()}`
          : "Order put on hold by Printful",
      };
    default:
      return null;
  }
}

export interface PrintfulWebhookStore {
  /**
   * Atomically checks `printfulEvents/{eventId}` for deduplication, resolves the matching order
   * (by `externalId` or `printfulOrderId`), applies `patch` (when present), and records the event.
   */
  applyWebhookEvent(params: {
    eventId: string;
    eventType: string;
    externalId?: string;
    printfulOrderId?: string;
    patch: OrderWebhookPatch | null;
    now: string;
  }): Promise<WebhookProcessOutcome>;
}

export function firestorePrintfulWebhookStore(): PrintfulWebhookStore {
  return {
    async applyWebhookEvent({ eventId, eventType, externalId, printfulOrderId, patch, now }) {
      const firestore = db();
      const eventRef = firestore.collection(PRINTFUL_EVENTS_COLLECTION).doc(eventId);

      // Resolve order reference outside the transaction if we need a query by printful.orderId.
      let orderRef = externalId ? firestore.collection(collections.orders).doc(externalId) : null;
      if (!orderRef && printfulOrderId) {
        const snap = await firestore
          .collection(collections.orders)
          .where("printful.orderId", "==", printfulOrderId)
          .limit(1)
          .get();
        const first = snap.docs[0];
        if (first) orderRef = first.ref;
      }

      return firestore.runTransaction(async (tx) => {
        const existingEvent = await tx.get(eventRef);
        if (existingEvent.exists) {
          return { status: "duplicate", eventId } as const;
        }

        if (!patch) {
          tx.set(eventRef, { eventId, type: eventType, status: "ignored", processedAt: now });
          return { status: "ignored", eventId } as const;
        }

        if (!orderRef) {
          tx.set(eventRef, { eventId, type: eventType, status: "order_not_found", processedAt: now });
          return { status: "order_not_found", eventId } as const;
        }

        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists) {
          tx.set(eventRef, { eventId, type: eventType, status: "order_not_found", processedAt: now });
          return { status: "order_not_found", eventId } as const;
        }

        const orderData = orderSnap.data() as Record<string, unknown>;
        const existingPrintful = (orderData.printful as Record<string, unknown> | undefined) ?? {};
        const existingDelivery = (orderData.delivery as Record<string, unknown> | undefined) ?? {};
        const currentStage = orderData.stage as OrderStage | undefined;

        const nextPrintful: Record<string, unknown> = {
          ...existingPrintful,
          ...(patch.printfulState ? { state: patch.printfulState } : {}),
          ...(patch.printfulOrderId ? { orderId: patch.printfulOrderId } : {}),
          ...(patch.trackingUrl ? { trackingUrl: patch.trackingUrl } : {}),
          ...(patch.lastError !== undefined ? { lastError: patch.lastError } : {}),
        };

        const update: Record<string, unknown> = {
          printful: nextPrintful,
          updatedAt: now,
        };

        if (patch.trackingNumber && existingDelivery.mode === "shipping") {
          update.delivery = {
            ...existingDelivery,
            tracking: patch.trackingNumber,
          };
        }

        if (
          patch.nextStage &&
          currentStage !== "delivered" &&
          currentStage !== "completed" &&
          currentStage !== "cancelled"
        ) {
          update.stage = patch.nextStage;
        }

        tx.update(orderRef, update);
        tx.set(eventRef, {
          eventId,
          type: eventType,
          orderId: orderRef.id,
          status: "processed",
          processedAt: now,
        });

        return { status: "processed", eventId, orderId: orderRef.id } as const;
      });
    },
  };
}

export type PrintfulWebhookDeps = {
  secret?: string;
  store?: () => PrintfulWebhookStore;
  now?: () => string;
};

const NO_STORE = { "cache-control": "no-store" };

/**
 * Handler for `POST /api/webhooks/printful`.
 * Verifies `X-PF-Signature`, deduplicates via `printfulEvents`, and applies order state updates.
 */
export async function handlePrintfulWebhook(
  request: Request,
  deps: PrintfulWebhookDeps = {},
): Promise<Response> {
  const rawBody = await request.text();
  const sig = verifyPrintfulSignature(rawBody, request.headers.get("x-pf-signature"), deps.secret);
  if (!sig.ok) {
    if (sig.reason === "unconfigured") {
      return NextResponse.json({ error: "webhook_unconfigured" }, { status: 503, headers: NO_STORE });
    }
    return NextResponse.json({ error: "invalid_signature" }, { status: 401, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }

  const parsed = PrintfulWebhookPayload.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }

  const event = parsed.data;
  const eventId = derivePrintfulEventId(event);
  const patch = mapPrintfulEventToOrderPatch(event);
  const now = (deps.now ?? (() => new Date().toISOString()))();

  try {
    const store = (deps.store ?? firestorePrintfulWebhookStore)();
    const outcome = await store.applyWebhookEvent({
      eventId,
      eventType: event.type,
      externalId: event.data.order?.external_id,
      printfulOrderId: event.data.order?.id !== undefined ? String(event.data.order.id) : undefined,
      patch,
      now,
    });
    return NextResponse.json({ ok: true, ...outcome }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error("[webhooks/printful] failed", err instanceof Error ? err.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: NO_STORE });
  }
}
