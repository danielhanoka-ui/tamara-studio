import "server-only";
import { z } from "zod";

const DEFAULT_PRINTFUL_BASE_URL = "https://api.printful.com";
const DEFAULT_TIMEOUT_MS = 15_000;

export type PrintfulErrorKind = "unconfigured" | "http_error" | "network_error" | "invalid_response";

export class PrintfulError extends Error {
  readonly kind: PrintfulErrorKind;
  readonly status?: number;
  readonly retryable: boolean;

  constructor(
    kind: PrintfulErrorKind,
    message: string,
    options: { status?: number; retryable: boolean } = { retryable: false },
  ) {
    super(message);
    this.name = "PrintfulError";
    this.kind = kind;
    this.status = options.status;
    this.retryable = options.retryable;
  }
}

export type PrintfulRecipient = {
  name: string;
  address1: string;
  city: string;
  country_code: string;
  state_code?: string;
  zip?: string;
  phone?: string;
};

export type PrintfulOrderItem = {
  sync_variant_id?: number;
  variant_id?: number;
  external_variant_id?: string;
  quantity: number;
  retail_price?: string;
  name?: string;
};

export type PrintfulDraftOrderInput = {
  /** Our Firestore order document ID; sent as `external_id` to prevent duplicate orders in Printful. */
  orderId: string;
  recipient: PrintfulRecipient;
  items: PrintfulOrderItem[];
};

export type PrintfulDraftOrderResult = {
  printfulOrderId: string;
  status: string;
  externalId: string;
};

export type PrintfulClientDeps = {
  apiKey?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
};

const PrintfulCreateOrderResponse = z.object({
  code: z.number().optional(),
  result: z.object({
    id: z.union([z.number(), z.string()]),
    status: z.string().optional(),
    external_id: z.string().nullable().optional(),
  }),
});

/**
 * Creates a Printful draft order (`confirm: false`) with `external_id: input.orderId`.
 * Per docs/05 section 5.5, orders are created as drafts (never auto-confirmed for payment) so Tamara
 * reviews and approves them in Printful until the flow is battle-tested.
 */
export async function createDraftOrder(
  input: PrintfulDraftOrderInput,
  deps: PrintfulClientDeps = {},
): Promise<PrintfulDraftOrderResult> {
  const apiKey = deps.apiKey ?? process.env.PRINTFUL_API_KEY;
  if (!apiKey) {
    throw new PrintfulError("unconfigured", "PRINTFUL_API_KEY is not configured", { retryable: false });
  }

  const baseUrl = (deps.baseUrl ?? DEFAULT_PRINTFUL_BASE_URL).replace(/\/+$/, "");
  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/orders?confirm=false`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        external_id: input.orderId,
        confirm: false,
        recipient: input.recipient,
        items: input.items,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "Error";
    throw new PrintfulError("network_error", `Printful request failed (${name})`, { retryable: true });
  }

  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new PrintfulError("http_error", `Printful API returned HTTP ${response.status}`, {
      status: response.status,
      retryable,
    });
  }

  const raw: unknown = await response.json().catch(() => null);
  const parsed = PrintfulCreateOrderResponse.safeParse(raw);
  if (!parsed.success) {
    throw new PrintfulError("invalid_response", "Printful API returned an unexpected payload", {
      retryable: false,
    });
  }

  return {
    printfulOrderId: String(parsed.data.result.id),
    status: parsed.data.result.status ?? "draft",
    externalId: parsed.data.result.external_id ?? input.orderId,
  };
}
