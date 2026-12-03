/**
 * POST /api/inquiries: stores the inquiry behind a WhatsApp click (docs/01 section 1.7, docs/06 sections
 * 6.4 and 6.6). The browser has already left for WhatsApp, so nothing here is shown to the visitor; the
 * status codes are for monitoring and tests.
 *
 * Never log the body: item choices can hold a family name or a dedication.
 */
import { isDemoData } from "@/core/demo";
import { consumeRateLimit, createInquiryFromBeacon, getPublishedProductsByIds, globalCap, rateLimitClientKey, RateLimitMisconfigured } from "@/core/data";
import { InquiryBeacon } from "@/core/schemas";
import { site } from "@/core/site";
import { verifyAppCheck } from "@/features/inquiry/server/app-check";
import { clientIp, originAllowed, readJsonBody, resolveItems } from "@/features/inquiry/server/request";
import { notifyAdmin } from "@/features/notifications/notify";

/** Generous for a family behind one router; tight enough to make flooding pointless. */
const POLICY = { limit: 30, windowMs: 10 * 60 * 1000 };
/**
 * Second line of defence: at most this many stored inquiries per minute on each server instance, whoever sends
 * them (a small studio gets a handful a day). Checked in memory, before Firestore is touched.
 */
const GLOBAL = globalCap({ limit: 60, windowMs: 60 * 1000 });
let saltWarned = false;

const json = (status: number, body: Record<string, unknown>, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

export async function POST(request: Request): Promise<Response> {
  // A demo deployment answers on several addresses, so there the request's own host is the reference.
  const host = request.headers.get("host");
  const reference = isDemoData() && host ? `https://${host}` : site.url;
  if (!originAllowed(request.headers, reference)) return json(403, { error: "origin" });

  const body = await readJsonBody(request);
  if (!body.ok) return json(body.status, { error: "body" });

  // APP CHECK: see src/features/inquiry/server/app-check.ts. Not enforced until the cloud project exists.
  const raw = body.value as { appCheckToken?: unknown } | null;
  const appCheck = await verifyAppCheck(raw && typeof raw === "object" ? raw.appCheckToken : undefined);
  if (!appCheck.ok) return json(401, { error: "app_check" });

  const parsed = InquiryBeacon.safeParse(body.value);
  if (!parsed.success) return json(400, { error: "invalid" });
  const beacon = parsed.data;

  if (GLOBAL.full()) return json(429, { error: "rate_limited" }, { "retry-after": "60" });

  try {
    // The client's address only, from the position the trusted proxy wrote (TRUSTED_PROXY_HOPS).
    const key = rateLimitClientKey(clientIp(request.headers));
    const limit = await consumeRateLimit("inquiries", key, POLICY);
    if (!limit.allowed) return json(429, { error: "rate_limited" }, { "retry-after": String(limit.retryAfterSeconds) });
    if (!GLOBAL.count()) return json(429, { error: "rate_limited" }, { "retry-after": "60" });

    const ids = beacon.items.flatMap((i) => (i.productId ? [i.productId] : []));
    const published = await getPublishedProductsByIds(ids);
    const items = resolveItems(beacon.items, published);
    const outcome = await createInquiryFromBeacon({ ...beacon, items });
    // A conflict is never reported as stored: the token belongs to another inquiry, which stays untouched.
    if (outcome === "conflict") return json(409, { error: "conflict" });
    if (outcome === "created" && !isDemoData()) {
      // Best-effort notification to Tamara; never blocks or fails the inquiry response.
      try {
        await notifyAdmin({
          kind: "new_inquiry",
          title: "פנייה חדשה באתר",
          body: "נפתחה פנייה חדשה בוואטסאפ.",
          url: "/admin/inquiries",
        });
      } catch {
        console.error("[api/inquiries] failed to dispatch admin notification");
      }
    }
    return json(outcome === "created" ? 201 : 200, { created: outcome === "created" });
  } catch (e) {
    if (e instanceof RateLimitMisconfigured) {
      // Fail closed: without the secret salt the stored hashes could be reversed. No request data in the log.
      if (!saltWarned) console.error("[api/inquiries] RATE_LIMIT_SALT is not configured; refusing inquiries until it is set (apphosting.yaml)");
      saltWarned = true;
      return json(503, { error: "unavailable" });
    }
    // Only the error kind, never the payload.
    console.error("[api/inquiries] failed to store inquiry", (e as { code?: unknown }).code ?? (e as Error).name);
    return json(500, { error: "server" });
  }
}
