import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  derivePrintfulEventId,
  handlePrintfulWebhook,
  mapPrintfulEventToOrderPatch,
  verifyPrintfulSignature,
  type PrintfulWebhookStore,
} from "./webhook";

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

describe("verifyPrintfulSignature", () => {
  const secret = "whsec_test_secret";

  it("accepts valid HMAC-SHA256 hex signatures (with or without sha256= prefix)", () => {
    const body = JSON.stringify({ type: "package_shipped" });
    const sig = sign(body, secret);
    expect(verifyPrintfulSignature(body, sig, secret)).toEqual({ ok: true });
    expect(verifyPrintfulSignature(body, `sha256=${sig}`, secret)).toEqual({ ok: true });
  });

  it("rejects missing secret, missing header, malformed hex, or wrong signature", () => {
    const body = '{"type":"order_failed"}';
    expect(verifyPrintfulSignature(body, sign(body, secret), undefined)).toEqual({
      ok: false,
      reason: "unconfigured",
    });
    expect(verifyPrintfulSignature(body, sign(body, "REPLACE_ME"), "REPLACE_ME")).toEqual({
      ok: false,
      reason: "unconfigured",
    });
    expect(verifyPrintfulSignature(body, null, secret)).toEqual({
      ok: false,
      reason: "missing_signature",
    });
    expect(verifyPrintfulSignature(body, "not-a-hex-digest", secret)).toEqual({
      ok: false,
      reason: "invalid_signature",
    });
    expect(verifyPrintfulSignature(body, sign(body, "wrong-secret"), secret)).toEqual({
      ok: false,
      reason: "invalid_signature",
    });
  });
});

describe("mapPrintfulEventToOrderPatch", () => {
  it("maps package_shipped to submitted + tracking + delivered stage", () => {
    const patch = mapPrintfulEventToOrderPatch({
      type: "package_shipped",
      data: {
        order: { id: 1001, external_id: "ord_1" },
        shipment: {
          tracking_number: "IL123456789",
          tracking_url: "https://track.example.com/IL123456789",
        },
      },
    });

    expect(patch).toEqual({
      printfulState: "submitted",
      printfulOrderId: "1001",
      trackingUrl: "https://track.example.com/IL123456789",
      trackingNumber: "IL123456789",
      nextStage: "delivered",
    });
  });

  it("maps order_failed and order_put_hold to failed with lastError", () => {
    expect(
      mapPrintfulEventToOrderPatch({
        type: "order_failed",
        data: { order: { id: 2002 }, reason: "Card declined" },
      }),
    ).toEqual({
      printfulState: "failed",
      printfulOrderId: "2002",
      lastError: "Card declined",
    });

    expect(
      mapPrintfulEventToOrderPatch({
        type: "order_put_hold",
        data: { order: { id: 3003 }, reason: "Address verification needed" },
      }),
    ).toEqual({
      printfulState: "failed",
      printfulOrderId: "3003",
      lastError: "on_hold: Address verification needed",
    });
  });

  it("returns null for unhandled event types", () => {
    expect(mapPrintfulEventToOrderPatch({ type: "product_synced", data: {} })).toBeNull();
  });
});

describe("handlePrintfulWebhook", () => {
  const secret = "whsec_test_123";

  it("returns 503 when webhook secret is unconfigured and 401 when signature is invalid", async () => {
    const req1 = new Request("https://tamara-design.biz/api/webhooks/printful", {
      method: "POST",
      body: JSON.stringify({ type: "order_failed", data: {} }),
    });
    const res1 = await handlePrintfulWebhook(req1, { secret: "" });
    expect(res1.status).toBe(503);

    const req2 = new Request("https://tamara-design.biz/api/webhooks/printful", {
      method: "POST",
      headers: { "x-pf-signature": "0".repeat(64) },
      body: JSON.stringify({ type: "order_failed", data: {} }),
    });
    const res2 = await handlePrintfulWebhook(req2, { secret });
    expect(res2.status).toBe(401);
  });

  it("deduplicates repeated event IDs and applies valid events once", async () => {
    const seen = new Set<string>();
    const applied: Array<{ eventId: string; eventType: string; externalId?: string }> = [];

    const store: PrintfulWebhookStore = {
      async applyWebhookEvent({ eventId, eventType, externalId, patch }) {
        if (seen.has(eventId)) return { status: "duplicate", eventId };
        seen.add(eventId);
        if (!patch) return { status: "ignored", eventId };
        applied.push({ eventId, eventType, externalId });
        return { status: "processed", eventId, orderId: externalId ?? "unknown" };
      },
    };

    const payload = {
      id: "evt_999",
      type: "package_shipped",
      created: 1730000000,
      data: {
        order: { id: 42, external_id: "ord_42" },
        shipment: { tracking_number: "TRK42", tracking_url: "https://track.example.com/42" },
      },
    };
    const body = JSON.stringify(payload);
    const sig = sign(body, secret);

    const makeReq = () =>
      new Request("https://tamara-design.biz/api/webhooks/printful", {
        method: "POST",
        headers: { "content-type": "application/json", "x-pf-signature": sig },
        body,
      });

    const first = await handlePrintfulWebhook(makeReq(), { secret, store: () => store });
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      ok: true,
      status: "processed",
      eventId: "evt_999",
      orderId: "ord_42",
    });

    const second = await handlePrintfulWebhook(makeReq(), { secret, store: () => store });
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({
      ok: true,
      status: "duplicate",
      eventId: "evt_999",
    });

    expect(applied).toHaveLength(1);
    expect(derivePrintfulEventId({ type: "order_failed", created: 100, data: { order: { id: 1 } } })).toMatch(
      /^[0-9a-f]{40}$/,
    );
  });

  it("returns 400 on invalid JSON body even when signature matches", async () => {
    const body = "{not-json";
    const req = new Request("https://tamara-design.biz/api/webhooks/printful", {
      method: "POST",
      headers: { "x-pf-signature": sign(body, secret) },
      body,
    });
    const store: PrintfulWebhookStore = { applyWebhookEvent: vi.fn() };
    const res = await handlePrintfulWebhook(req, { secret, store: () => store });
    expect(res.status).toBe(400);
    expect(store.applyWebhookEvent).not.toHaveBeenCalled();
  });
});
