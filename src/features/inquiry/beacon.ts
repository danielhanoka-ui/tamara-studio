import type { InquiryBeacon } from "@/core/schemas";

export const INQUIRIES_ENDPOINT = "/api/inquiries";

/**
 * Fire and forget. `sendBeacon` survives the page being backgrounded or unloaded by the jump to WhatsApp;
 * a string body goes out as text/plain, which needs no CORS preflight. The keepalive fetch covers
 * browsers where sendBeacon is missing or refuses the payload. Safe to call twice for the same token: the
 * server is idempotent on it.
 */
export function sendInquiryBeacon(beacon: InquiryBeacon, appCheckToken?: string): void {
  const payload = appCheckToken ? { ...beacon, appCheckToken } : beacon;
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(INQUIRIES_ENDPOINT, body)) return;
  } catch {
    // fall through to fetch
  }
  void fetch(INQUIRIES_ENDPOINT, { method: "POST", body, keepalive: true, headers: { "content-type": "text/plain;charset=UTF-8" } }).catch(() => {});
}
