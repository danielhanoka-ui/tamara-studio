/**
 * Request helpers for POST /api/inquiries. Kept free of Firestore so they can be unit tested.
 */
import type { InquiryItem, Product } from "@/core/schemas";

export const MAX_BODY_BYTES = 16 * 1024;

export type BodyResult = { ok: true; value: unknown } | { ok: false; status: 400 | 413 | 415 };

/**
 * `navigator.sendBeacon` with a string sends `text/plain;charset=UTF-8`; a fetch fallback may send JSON.
 * Both are parsed as JSON. The body is read with a hard cap, so a missing or lying Content-Length cannot
 * make the server buffer more than MAX_BODY_BYTES.
 */
export async function readJsonBody(request: Request, max: number = MAX_BODY_BYTES): Promise<BodyResult> {
  const type = (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (type !== "" && type !== "text/plain" && type !== "application/json") return { ok: false, status: 415 };
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > max) return { ok: false, status: 413 };
  if (!request.body) return { ok: false, status: 400 };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return { ok: false, status: 413 };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) };
  } catch {
    return { ok: false, status: 400 };
  }
}

/**
 * How many X-Forwarded-For entries, counted from the right, were added by proxies we trust (TRUSTED_PROXY_HOPS).
 * The client's address is the entry at that position: everything to its left was sent by the client and can
 * say anything. Default 1, the right-most entry, which the nearest proxy appends and no client can forge. If
 * that turns out to be a proxy's own address on App Hosting, all visitors share one bucket: stricter, never
 * spoofable. Confirm against a real deployment (.env.example, apphosting.yaml). 0 ignores the header.
 */
export function trustedProxyHops(value: string | undefined = process.env.TRUSTED_PROXY_HOPS): number {
  const raw = value?.trim();
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const n = Number(raw);
  return n <= 10 ? n : 1;
}

/** The client address for rate limiting, from the trusted position in X-Forwarded-For; else a constant bucket. */
export function clientIp(headers: Headers, hops: number = trustedProxyHops()): string {
  if (hops === 0) return "unknown";
  const entries = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  // Fewer entries than trusted hops: the request did not come through the expected proxies. Shared bucket.
  if (entries.length < hops) return "unknown";
  return entries[entries.length - hops]!;
}

/**
 * Cheap filter against other sites posting into the endpoint. A missing Origin is allowed (some beacons
 * omit it); a present one must match this host or the canonical site.
 */
export function originAllowed(headers: Headers, siteUrl: string): boolean {
  const origin = headers.get("origin");
  if (!origin) return true;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  for (const h of [headers.get("host"), headers.get("x-forwarded-host")]) if (h) allowed.add(h.split(",")[0]!.trim());
  try {
    allowed.add(new URL(siteUrl).host);
  } catch {
    // ignore a malformed site URL
  }
  return allowed.has(host);
}

/**
 * The browser's items are display hints only. Where a productId is given and matches a published product,
 * name and slug come from the database; otherwise the id and slug are dropped and the (schema-capped) name
 * stays as plain text. Empty choices are removed.
 */
export function resolveItems(items: InquiryItem[], published: ReadonlyMap<string, Product>): InquiryItem[] {
  return items.map((item) => {
    const choices: Record<string, string> = {};
    for (const [k, v] of Object.entries(item.choices)) {
      const key = k.trim();
      const value = v.trim();
      if (key && value) choices[key] = value;
    }
    const product = item.productId ? published.get(item.productId) : undefined;
    // SIMULATION: `simulationId` is dropped until POST /api/simulations exists. When it does, keep it only
    // after checking that the simulation exists and was created for this product, so a forged id cannot
    // pull someone else's image into this inquiry page.
    if (product) return { productId: product.id, productName: product.name, productSlug: product.slug, choices, qty: item.qty };
    return { productName: item.productName.trim() || "פריט", choices, qty: item.qty };
  });
}
