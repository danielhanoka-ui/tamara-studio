/**
 * Pure decisions for the WhatsApp hand-off (docs/01 section 1.7): which device we are on, which path the
 * click takes, and what travels in the beacon.
 */
import type { InquiryBeacon, InquiryItem } from "@/core/schemas";
import { detectInAppBrowser, type InAppBrowser } from "@/core/whatsapp";

export type Device = "mobile" | "tablet" | "desktop";
export type HandoffMode = "mobile" | "desktop" | "in_app";

export function detectDevice(userAgent: string, maxTouchPoints = 0): Device {
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(userAgent)) return "tablet";
  if (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent)) return "tablet";
  // iPadOS reports itself as a Mac; touch support gives it away.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(userAgent)) return "mobile";
  return "desktop";
}

export function handoffMode(userAgent: string, maxTouchPoints = 0): { mode: HandoffMode; device: Device; inApp: InAppBrowser } {
  const device = detectDevice(userAgent, maxTouchPoints);
  const inApp = detectInAppBrowser(userAgent);
  if (inApp) return { mode: "in_app", device, inApp };
  return { mode: device === "desktop" ? "desktop" : "mobile", device, inApp };
}

/** `utm_*` parameters from the landing URL, capped to what the schema accepts. */
export function utmFromSearch(search: string): Record<string, string> | undefined {
  const params = new URLSearchParams(search);
  const out: Record<string, string> = {};
  for (const [k, v] of params) {
    if (!/^utm_[a-z_]{1,36}$/.test(k) || !v) continue;
    out[k] = v.slice(0, 120);
    if (Object.keys(out).length >= 8) break;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Free text and a target date from the custom-order and events flows. Empty values are left out. */
export type InquiryDetails = { note?: string; targetDate?: string };

export function buildBeacon(args: {
  token: string;
  source: InquiryBeacon["source"];
  items: InquiryItem[];
  device: Device;
  utm?: Record<string, string>;
  details?: InquiryDetails;
}): InquiryBeacon {
  const note = args.details?.note?.trim().slice(0, 1000);
  const targetDate = args.details?.targetDate?.trim();
  return {
    token: args.token,
    source: args.source,
    items: args.items.slice(0, 30),
    device: args.device,
    ...(args.utm ? { utm: args.utm } : {}),
    ...(note ? { note } : {}),
    ...(targetDate ? { targetDate } : {}),
  };
}
