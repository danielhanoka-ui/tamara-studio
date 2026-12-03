import { describe, expect, it } from "vitest";
import type { Product } from "@/core/schemas";
import { clientIp, MAX_BODY_BYTES, originAllowed, readJsonBody, resolveItems, trustedProxyHops } from "@/features/inquiry/server/request";

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/inquiries", { method: "POST", body, headers, duplex: "half" } as RequestInit);

describe("readJsonBody", () => {
  it("parses a beacon sent as text/plain and a fetch sent as JSON", async () => {
    expect(await readJsonBody(post('{"a":1}', { "content-type": "text/plain;charset=UTF-8" }))).toEqual({ ok: true, value: { a: 1 } });
    expect(await readJsonBody(post('{"a":"מגש"}', { "content-type": "application/json" }))).toEqual({ ok: true, value: { a: "מגש" } });
  });

  it("refuses other content types, malformed JSON and oversized bodies even without a Content-Length", async () => {
    expect(await readJsonBody(post("a=1", { "content-type": "application/x-www-form-urlencoded" }))).toEqual({ ok: false, status: 415 });
    expect(await readJsonBody(post("{nope", { "content-type": "text/plain" }))).toEqual({ ok: false, status: 400 });
    expect(await readJsonBody(post("{}", { "content-type": "text/plain", "content-length": String(MAX_BODY_BYTES + 1) }))).toEqual({ ok: false, status: 413 });
    const big = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array(MAX_BODY_BYTES));
        c.enqueue(new Uint8Array(10));
        c.close();
      },
    });
    expect(await readJsonBody(post(big, { "content-type": "text/plain" }))).toEqual({ ok: false, status: 413 });
  });
});

describe("clientIp and originAllowed", () => {
  it("takes the address the trusted proxy appended, not what the client put on the left", () => {
    const real = new Headers({ "x-forwarded-for": "203.0.113.7" });
    expect(clientIp(real, 1)).toBe("203.0.113.7");
    // The client sends its own X-Forwarded-For; the proxy appends the real address after it.
    for (const spoof of ["1.2.3.4", "1.2.3.4, 5.6.7.8", "unknown", " , ,9.9.9.9"]) {
      expect(clientIp(new Headers({ "x-forwarded-for": `${spoof}, 203.0.113.7` }), 1)).toBe("203.0.113.7");
    }
    // Two trusted hops (e.g. a load balancer that appends the client and then itself).
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.7, 10.0.0.1" }), 2)).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }), 2)).toBe("203.0.113.7");
  });

  it("falls back to one shared bucket when the header is missing, too short or ignored, and ignores X-Real-IP", () => {
    expect(clientIp(new Headers(), 1)).toBe("unknown");
    expect(clientIp(new Headers({ "x-real-ip": "1.2.3.4" }), 1)).toBe("unknown");
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7" }), 2)).toBe("unknown");
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.7" }), 0)).toBe("unknown");
  });

  it("reads the number of trusted hops from the environment, defaulting to 1", () => {
    expect(trustedProxyHops(undefined)).toBe(1);
    expect(trustedProxyHops("2")).toBe(2);
    expect(trustedProxyHops("0")).toBe(0);
    for (const bad of ["", "-1", "1.5", "x", "99"]) expect(trustedProxyHops(bad)).toBe(1);
  });

  it("allows same-host and canonical origins, and a missing Origin; refuses other sites", () => {
    const site = "https://tamara-design.biz";
    expect(originAllowed(new Headers({ host: "localhost:3000", origin: "http://localhost:3000" }), site)).toBe(true);
    expect(originAllowed(new Headers({ host: "internal:8080", origin: "https://tamara-design.biz" }), site)).toBe(true);
    expect(originAllowed(new Headers({ host: "localhost:3000" }), site)).toBe(true);
    expect(originAllowed(new Headers({ host: "localhost:3000", origin: "https://evil.example" }), site)).toBe(false);
    expect(originAllowed(new Headers({ host: "localhost:3000", origin: "null" }), site)).toBe(false);
  });
});

describe("resolveItems", () => {
  const product = { id: "round-tray", name: "מגש אפוקסי עגול", slug: "round-epoxy-tray", status: "published" } as Product;
  const published = new Map([[product.id, product]]);

  it("takes name and slug from the database for a known product", () => {
    expect(
      resolveItems([{ productId: "round-tray", productName: "שם מזויף", productSlug: "evil", choices: { גוון: " כחול ים ", הקדשה: "  " }, qty: 2, simulationId: "x" }], published),
    ).toEqual([{ productId: "round-tray", productName: "מגש אפוקסי עגול", productSlug: "round-epoxy-tray", choices: { גוון: "כחול ים" }, qty: 2 }]);
  });

  it("drops an unknown or unpublished id and any client slug, keeping the name as text", () => {
    expect(resolveItems([{ productId: "made-up", productName: "משהו", productSlug: "x", choices: {}, qty: 1 }], published)).toEqual([
      { productName: "משהו", choices: {}, qty: 1 },
    ]);
  });
});
