import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { allowedOrigins, isAllowedOrigin, roles, type Role } from "@/core/auth/allowlist";
import { db } from "@/core/firebase/admin";
import { collections, type Customer, type Order } from "@/core/schemas";
import { site } from "@/core/site";
import { requireTaskCaller } from "@/core/tasks/auth";
import {
  createDraftOrder,
  PrintfulError,
  type PrintfulDraftOrderInput,
  type PrintfulDraftOrderResult,
} from "./client";

export type PrintfulState = "none" | "queued" | "submitted" | "failed";

export type QueuePrintfulResult =
  | { ok: true; orderId: string; state: "queued" }
  | {
      ok: false;
      reason: "not_found" | "not_printful" | "not_ready" | "already_queued" | "already_submitted" | "already_failed";
      currentState?: PrintfulState;
    };

export type ExecutePrintfulResult =
  | { ok: true; orderId: string; printfulOrderId: string; alreadySubmitted?: boolean }
  | {
      ok: false;
      reason: "not_found" | "invalid_state" | "missing_shipping_address" | "submit_failed";
      currentState?: PrintfulState;
      retryable?: boolean;
      error?: string;
    };

export interface PrintfulOrderStore {
  /**
   * Atomically transitions `orders/{orderId}.printful.state` from `none` -> `queued`.
   * Rejects any other state to prevent double-submit.
   */
  transitionToQueued(orderId: string, now: string): Promise<QueuePrintfulResult>;

  /** Loads the order and its customer record for submission. */
  loadOrderForSubmit(orderId: string): Promise<{ order: Order; customer: Customer | null } | null>;

  /** Marks the order as submitted with the Printful order ID. */
  markSubmitted(orderId: string, printfulOrderId: string, now: string): Promise<void>;

  /** Marks the order as failed with a safe error summary (no PII). */
  markFailed(orderId: string, errorMessage: string, now: string): Promise<void>;
}

export function firestorePrintfulOrderStore(): PrintfulOrderStore {
  return {
    async transitionToQueued(orderId, now) {
      const firestore = db();
      const ref = firestore.collection(collections.orders).doc(orderId);

      return firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return { ok: false, reason: "not_found" } as const;

        const data = snap.data() as Record<string, unknown>;
        if (data.fulfiller !== "printful") {
          return { ok: false, reason: "not_printful" } as const;
        }

        const stage = data.stage as string | undefined;
        const payment = data.payment as { status?: string } | undefined;
        if (stage === "cancelled" || payment?.status !== "paid") {
          return { ok: false, reason: "not_ready" } as const;
        }

        const printful = (data.printful as { state?: PrintfulState } | undefined) ?? { state: "none" };
        const currentState: PrintfulState = printful.state ?? "none";

        if (currentState !== "none") {
          const reason =
            currentState === "queued"
              ? "already_queued"
              : currentState === "submitted"
                ? "already_submitted"
                : "already_failed";
          return { ok: false, reason, currentState } as const;
        }

        tx.update(ref, {
          printful: {
            ...printful,
            state: "queued",
          },
          updatedAt: now,
        });

        return { ok: true, orderId, state: "queued" } as const;
      });
    },

    async loadOrderForSubmit(orderId) {
      const firestore = db();
      const orderSnap = await firestore.collection(collections.orders).doc(orderId).get();
      if (!orderSnap.exists) return null;
      const order = { id: orderSnap.id, ...(orderSnap.data() as Omit<Order, "id">) } as Order;

      let customer: Customer | null = null;
      if (order.customerId) {
        const customerSnap = await firestore.collection(collections.customers).doc(order.customerId).get();
        if (customerSnap.exists) {
          customer = { id: customerSnap.id, ...(customerSnap.data() as Omit<Customer, "id">) } as Customer;
        }
      }
      return { order, customer };
    },

    async markSubmitted(orderId, printfulOrderId, now) {
      const firestore = db();
      const ref = firestore.collection(collections.orders).doc(orderId);
      await ref.update({
        "printful.state": "submitted",
        "printful.orderId": printfulOrderId,
        "printful.lastError": null,
        updatedAt: now,
      });
    },

    async markFailed(orderId, errorMessage, now) {
      const firestore = db();
      const ref = firestore.collection(collections.orders).doc(orderId);
      await ref.update({
        "printful.state": "failed",
        "printful.lastError": errorMessage.slice(0, 300),
        updatedAt: now,
      });
    },
  };
}

export type PrintfulSubmitDeps = {
  store?: () => PrintfulOrderStore;
  submitDraft?: (input: PrintfulDraftOrderInput) => Promise<PrintfulDraftOrderResult>;
  now?: () => string;
};

/**
 * Transitions `orders/{orderId}.printful.state` from `none` -> `queued` in a Firestore transaction.
 * Prevents double-submit from repeated clicks or concurrent requests.
 */
export async function queuePrintfulOrder(
  orderId: string,
  deps: Pick<PrintfulSubmitDeps, "store" | "now"> = {},
): Promise<QueuePrintfulResult> {
  const store = (deps.store ?? firestorePrintfulOrderStore)();
  const now = (deps.now ?? (() => new Date().toISOString()))();
  return store.transitionToQueued(orderId, now);
}

function buildDraftOrderInput(order: Order, customer: Customer | null): PrintfulDraftOrderInput | null {
  const address = order.delivery.mode === "shipping" ? order.delivery.address?.trim() : undefined;
  if (!address) return null;

  return {
    orderId: order.id,
    recipient: {
      name: customer?.name || "Customer",
      address1: address,
      city: "Israel",
      country_code: "IL",
      ...(customer?.phone ? { phone: customer.phone } : {}),
    },
    items: order.items.map((item) => ({
      ...(item.productId ? { external_variant_id: item.productId } : {}),
      quantity: item.qty,
      name: item.productName,
    })),
  };
}

/**
 * Executes the Printful draft order submission for a `queued` order.
 * Marks the order `submitted` on success or `failed` with a safe error summary on failure.
 */
export async function executePrintfulSubmit(
  orderId: string,
  deps: PrintfulSubmitDeps = {},
): Promise<ExecutePrintfulResult> {
  const store = (deps.store ?? firestorePrintfulOrderStore)();
  const submitDraft = deps.submitDraft ?? createDraftOrder;
  const now = (deps.now ?? (() => new Date().toISOString()))();

  const loaded = await store.loadOrderForSubmit(orderId);
  if (!loaded) {
    return { ok: false, reason: "not_found" };
  }

  const { order, customer } = loaded;
  const state: PrintfulState = order.printful?.state ?? "none";

  if (state === "submitted" && order.printful?.orderId) {
    return { ok: true, orderId, printfulOrderId: order.printful.orderId, alreadySubmitted: true };
  }

  if (state !== "queued") {
    return { ok: false, reason: "invalid_state", currentState: state };
  }

  const draftInput = buildDraftOrderInput(order, customer);
  if (!draftInput) {
    await store.markFailed(orderId, "missing_shipping_address", now);
    return { ok: false, reason: "missing_shipping_address", retryable: false, error: "missing_shipping_address" };
  }

  try {
    const result = await submitDraft(draftInput);
    await store.markSubmitted(orderId, result.printfulOrderId, now);
    return { ok: true, orderId, printfulOrderId: result.printfulOrderId };
  } catch (err) {
    const safeMessage =
      err instanceof PrintfulError
        ? `${err.kind}${err.status ? `:${err.status}` : ""}`
        : "unexpected_error";
    const retryable = err instanceof PrintfulError ? err.retryable : false;
    await store.markFailed(orderId, safeMessage, now);
    console.error("[printful/submit] failed", safeMessage);
    return { ok: false, reason: "submit_failed", retryable, error: safeMessage };
  }
}

const NO_STORE = { "cache-control": "no-store" };

const TaskBody = z.object({
  orderId: z.string().min(1).max(128),
});

/**
 * Handler for `POST /api/tasks/printful-submit`. Protected by Cloud Tasks OIDC (`requireTaskCaller`).
 */
export async function handlePrintfulSubmitTask(
  request: Request,
  deps: PrintfulSubmitDeps = {},
): Promise<Response> {
  const denied = await requireTaskCaller(request);
  if (denied) return denied;

  const parsed = TaskBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }

  const result = await executePrintfulSubmit(parsed.data.orderId, deps);
  if (result.ok) {
    return NextResponse.json(result, { status: 200, headers: NO_STORE });
  }

  if (result.reason === "not_found") {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  if (result.reason === "invalid_state") {
    return NextResponse.json(
      { error: "invalid_state", currentState: result.currentState },
      { status: 409, headers: NO_STORE },
    );
  }
  if (result.retryable) {
    return NextResponse.json({ error: result.error ?? "retryable_error" }, { status: 503, headers: NO_STORE });
  }
  return NextResponse.json({ error: result.error ?? result.reason }, { status: 422, headers: NO_STORE });
}

export type AdminQueuePrintfulDeps = {
  getUser: () => Promise<{ role: Role } | null>;
  origins?: readonly string[];
  store?: () => PrintfulOrderStore;
  now?: () => string;
};

/**
 * Handler for `POST /api/admin/orders/[id]/printful`.
 * Checks Origin, admin session cookie, and staff role before queueing the order in a transaction.
 */
export async function handleAdminQueuePrintful(
  request: Request,
  orderId: string,
  deps: AdminQueuePrintfulDeps,
): Promise<Response> {
  const origins = deps.origins ?? allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS);
  if (!isAllowedOrigin(request.headers.get("origin"), origins)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }

  const user = await deps.getUser();
  if (!user) return NextResponse.json({ error: "no_session" }, { status: 401, headers: NO_STORE });
  if (!roles.includes(user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  if (!orderId || orderId.length > 128 || orderId.includes("/")) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }

  const result = await queuePrintfulOrder(orderId, { store: deps.store, now: deps.now });
  if (result.ok) {
    return NextResponse.json(result, { status: 202, headers: NO_STORE });
  }
  if (result.reason === "not_found") {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  if (result.reason === "not_printful" || result.reason === "not_ready") {
    return NextResponse.json({ error: result.reason }, { status: 422, headers: NO_STORE });
  }
  return NextResponse.json(
    { error: result.reason, currentState: result.currentState },
    { status: 409, headers: NO_STORE },
  );
}
