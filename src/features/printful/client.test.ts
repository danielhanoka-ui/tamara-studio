import { describe, expect, it, vi } from "vitest";
import { createDraftOrder, PrintfulError, type PrintfulDraftOrderInput } from "./client";

const sampleInput: PrintfulDraftOrderInput = {
  orderId: "ord_123",
  recipient: {
    name: "Test Customer",
    address1: "Herzl 10",
    city: "Hadera",
    country_code: "IL",
  },
  items: [{ sync_variant_id: 98765, quantity: 1 }],
};

describe("createDraftOrder", () => {
  it("fails cleanly with typed unconfigured error when PRINTFUL_API_KEY is missing", async () => {
    const prev = process.env.PRINTFUL_API_KEY;
    delete process.env.PRINTFUL_API_KEY;
    try {
      await expect(createDraftOrder(sampleInput)).rejects.toSatisfy((err: unknown) => {
        return err instanceof PrintfulError && err.kind === "unconfigured" && err.retryable === false;
      });
    } finally {
      if (prev !== undefined) process.env.PRINTFUL_API_KEY = prev;
    }
  });

  it("sends confirm=false and external_id=orderId and returns parsed result", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 200,
          result: { id: 554433, status: "draft", external_id: "ord_123" },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const res = await createDraftOrder(sampleInput, {
      apiKey: "pf_test_key",
      baseUrl: "https://api.printful.com",
      fetchFn,
    });

    expect(res).toEqual({
      printfulOrderId: "554433",
      status: "draft",
      externalId: "ord_123",
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe("https://api.printful.com/orders?confirm=false");
    expect(init.method).toBe("POST");
    expect(init.headers.authorization).toBe("Bearer pf_test_key");

    const body = JSON.parse(init.body as string);
    expect(body.confirm).toBe(false);
    expect(body.external_id).toBe("ord_123");
    expect(body.items).toEqual(sampleInput.items);
  });

  it("marks 5xx and 429 HTTP responses as retryable, and 4xx as non-retryable", async () => {
    const fetch500 = vi.fn().mockResolvedValue(new Response("err", { status: 502 }));
    await expect(
      createDraftOrder(sampleInput, { apiKey: "k", fetchFn: fetch500 }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof PrintfulError && err.kind === "http_error" && err.status === 502 && err.retryable === true,
    );

    const fetch429 = vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 }));
    await expect(
      createDraftOrder(sampleInput, { apiKey: "k", fetchFn: fetch429 }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof PrintfulError && err.kind === "http_error" && err.status === 429 && err.retryable === true,
    );

    const fetch400 = vi.fn().mockResolvedValue(new Response("bad request", { status: 400 }));
    await expect(
      createDraftOrder(sampleInput, { apiKey: "k", fetchFn: fetch400 }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof PrintfulError && err.kind === "http_error" && err.status === 400 && err.retryable === false,
    );
  });

  it("maps network errors to retryable PrintfulError and malformed JSON to invalid_response", async () => {
    const fetchNet = vi.fn().mockRejectedValue(new TypeError("network down"));
    await expect(
      createDraftOrder(sampleInput, { apiKey: "k", fetchFn: fetchNet }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof PrintfulError && err.kind === "network_error" && err.retryable === true,
    );

    const fetchBadJson = vi.fn().mockResolvedValue(new Response(JSON.stringify({ wrong: true }), { status: 200 }));
    await expect(
      createDraftOrder(sampleInput, { apiKey: "k", fetchFn: fetchBadJson }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof PrintfulError && err.kind === "invalid_response" && err.retryable === false,
    );
  });
});
