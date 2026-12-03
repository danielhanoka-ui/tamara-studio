import { describe, expect, it, vi } from "vitest";
import type { Customer, Order } from "@/core/schemas";
import { PrintfulError } from "./client";
import {
  executePrintfulSubmit,
  handleAdminQueuePrintful,
  queuePrintfulOrder,
  type PrintfulOrderStore,
  type PrintfulState,
} from "./submit";

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "ord_1",
    token: "tok_1234567890123456789012",
    customerId: "cust_1",
    items: [{ productId: "prod_1", productName: "מגש נוי", choices: {}, qty: 1 }],
    agreedPrice: 180,
    stage: "in_production",
    payment: { status: "paid", amountPaid: 180, method: "bit" },
    fulfiller: "printful",
    delivery: { mode: "shipping", address: "הרצל 10, חדרה" },
    printful: { state: "none" },
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    ...overrides,
  };
}

function makeMemoryStore(initialOrders: Order[], customers: Customer[] = []): PrintfulOrderStore & {
  orders: Map<string, Order>;
} {
  const orders = new Map(initialOrders.map((o) => [o.id, structuredClone(o)]));
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  return {
    orders,
    async transitionToQueued(orderId, now) {
      const order = orders.get(orderId);
      if (!order) return { ok: false, reason: "not_found" };
      if (order.fulfiller !== "printful") return { ok: false, reason: "not_printful" };
      if (order.stage === "cancelled" || order.payment.status !== "paid") {
        return { ok: false, reason: "not_ready" };
      }
      const state: PrintfulState = order.printful.state ?? "none";
      if (state !== "none") {
        return {
          ok: false,
          reason:
            state === "queued"
              ? "already_queued"
              : state === "submitted"
                ? "already_submitted"
                : "already_failed",
          currentState: state,
        };
      }
      order.printful = { ...order.printful, state: "queued" };
      order.updatedAt = now;
      return { ok: true, orderId, state: "queued" };
    },
    async loadOrderForSubmit(orderId) {
      const order = orders.get(orderId);
      if (!order) return null;
      return { order: structuredClone(order), customer: customerMap.get(order.customerId) ?? null };
    },
    async markSubmitted(orderId, printfulOrderId, now) {
      const order = orders.get(orderId)!;
      order.printful = { state: "submitted", orderId: printfulOrderId };
      order.updatedAt = now;
    },
    async markFailed(orderId, errorMessage, now) {
      const order = orders.get(orderId)!;
      order.printful = { ...order.printful, state: "failed", lastError: errorMessage };
      order.updatedAt = now;
    },
  };
}

describe("queuePrintfulOrder", () => {
  it("transitions printful.state from none to queued and prevents double-submit", async () => {
    const store = makeMemoryStore([makeOrder()]);

    const first = await queuePrintfulOrder("ord_1", { store: () => store });
    expect(first).toEqual({ ok: true, orderId: "ord_1", state: "queued" });
    expect(store.orders.get("ord_1")?.printful.state).toBe("queued");

    const second = await queuePrintfulOrder("ord_1", { store: () => store });
    expect(second).toEqual({ ok: false, reason: "already_queued", currentState: "queued" });
  });

  it("rejects non-printful or unpaid orders", async () => {
    const store = makeMemoryStore([
      makeOrder({ id: "ord_tamara", fulfiller: "tamara" }),
      makeOrder({ id: "ord_unpaid", payment: { status: "unpaid", amountPaid: 0 } }),
    ]);

    expect(await queuePrintfulOrder("ord_tamara", { store: () => store })).toEqual({
      ok: false,
      reason: "not_printful",
    });
    expect(await queuePrintfulOrder("ord_unpaid", { store: () => store })).toEqual({
      ok: false,
      reason: "not_ready",
    });
  });
});

describe("executePrintfulSubmit", () => {
  it("submits draft order and marks state submitted on success", async () => {
    const store = makeMemoryStore(
      [makeOrder({ printful: { state: "queued" } })],
      [{ id: "cust_1", name: "דנה", phone: "+972501234567", createdAt: "2026-01-01T00:00:00.000Z" }],
    );
    const submitDraft = vi.fn().mockResolvedValue({
      printfulOrderId: "pf_777",
      status: "draft",
      externalId: "ord_1",
    });

    const res = await executePrintfulSubmit("ord_1", {
      store: () => store,
      submitDraft,
      now: () => "2026-01-02T12:00:00.000Z",
    });

    expect(res).toEqual({ ok: true, orderId: "ord_1", printfulOrderId: "pf_777" });
    expect(store.orders.get("ord_1")?.printful).toEqual({ state: "submitted", orderId: "pf_777" });
    expect(submitDraft).toHaveBeenCalledTimes(1);
  });

  it("marks state failed when Printful API returns an error", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = makeMemoryStore([makeOrder({ printful: { state: "queued" } })]);
    const submitDraft = vi
      .fn()
      .mockRejectedValue(new PrintfulError("http_error", "HTTP 502", { status: 502, retryable: true }));

    const res = await executePrintfulSubmit("ord_1", {
      store: () => store,
      submitDraft,
    });

    expect(res).toEqual({
      ok: false,
      reason: "submit_failed",
      retryable: true,
      error: "http_error:502",
    });
    expect(store.orders.get("ord_1")?.printful.state).toBe("failed");
    expect(store.orders.get("ord_1")?.printful.lastError).toBe("http_error:502");
    errSpy.mockRestore();
  });

  it("is idempotent when order is already submitted and rejects orders still in none state", async () => {
    const store = makeMemoryStore([
      makeOrder({ id: "ord_done", printful: { state: "submitted", orderId: "pf_99" } }),
      makeOrder({ id: "ord_none", printful: { state: "none" } }),
    ]);
    const submitDraft = vi.fn();

    expect(await executePrintfulSubmit("ord_done", { store: () => store, submitDraft })).toEqual({
      ok: true,
      orderId: "ord_done",
      printfulOrderId: "pf_99",
      alreadySubmitted: true,
    });
    expect(await executePrintfulSubmit("ord_none", { store: () => store, submitDraft })).toEqual({
      ok: false,
      reason: "invalid_state",
      currentState: "none",
    });
    expect(submitDraft).not.toHaveBeenCalled();
  });
});

describe("handleAdminQueuePrintful", () => {
  it("enforces origin and admin session before queueing", async () => {
    const store = makeMemoryStore([makeOrder()]);
    const origins = ["https://tamara-design.biz"];

    const badOriginReq = new Request("https://tamara-design.biz/api/admin/orders/ord_1/printful", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const resOrigin = await handleAdminQueuePrintful(badOriginReq, "ord_1", {
      getUser: async () => ({ role: "owner" }),
      origins,
      store: () => store,
    });
    expect(resOrigin.status).toBe(403);

    const noSessionReq = new Request("https://tamara-design.biz/api/admin/orders/ord_1/printful", {
      method: "POST",
      headers: { origin: "https://tamara-design.biz" },
    });
    const resNoSession = await handleAdminQueuePrintful(noSessionReq, "ord_1", {
      getUser: async () => null,
      origins,
      store: () => store,
    });
    expect(resNoSession.status).toBe(401);

    const okReq = new Request("https://tamara-design.biz/api/admin/orders/ord_1/printful", {
      method: "POST",
      headers: { origin: "https://tamara-design.biz" },
    });
    const resOk = await handleAdminQueuePrintful(okReq, "ord_1", {
      getUser: async () => ({ role: "owner" }),
      origins,
      store: () => store,
    });
    expect(resOk.status).toBe(202);
    expect(await resOk.json()).toEqual({ ok: true, orderId: "ord_1", state: "queued" });
  });
});
