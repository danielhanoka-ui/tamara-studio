/**
 * Custom-order and events requests (docs/01 section 1.6, /custom and /events). The visitor's answers
 * become one inquiry item, so they read in the WhatsApp message and on the shared inquiry page; the
 * full note and the target date also travel as the beacon's `details`. No name or phone is asked for.
 */
import type { InquiryItem } from "@/core/schemas";
import { quoteText } from "./product";

/** What the first /custom screen offers. Images are sample placeholders until real photos arrive. */
export const customKinds = [
  { key: "tray", label: "מגש", image: "/graphics/sample/product-1.svg" },
  { key: "coasters", label: "תחתיות", image: "/graphics/sample/product-2.svg" },
  { key: "vase", label: "כלי או אגרטל", image: "/graphics/sample/product-3.svg" },
  { key: "judaica", label: "יודאיקה", image: "/graphics/sample/product-4.svg" },
  { key: "sign", label: "שלט או ברכת הבית", image: "/graphics/sample/product-5.svg" },
  { key: "other", label: "משהו אחר", image: "/graphics/sample/product-7.svg" },
] as const;

export const occasions = [
  { key: "new-home", label: "בית חדש" },
  { key: "wedding", label: "חתונה" },
  { key: "birth", label: "לידה" },
  { key: "bar-mitzvah", label: "בר/בת מצווה" },
  { key: "holiday", label: "חג" },
  { key: "thanks", label: "תודה" },
] as const;

export function occasionLabel(key: string | undefined): string | undefined {
  return occasions.find((o) => o.key === key)?.label;
}

export const eventTypes = ["חתונה", "בר/בת מצווה", "ברית או לידה", "מתנות לעובדים בחג", "אירוע חברה", "אחר"] as const;

/** "2027-03-01" → "1.3.2027". */
export function displayDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${Number(m[3])}.${Number(m[2])}.${m[1]}` : "";
}

/** Whole number in 1..max, or the fallback. */
export function clampQty(raw: string | number, fallback = 1, max = 1000): number {
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : fallback;
}

function put(choices: Record<string, string>, key: string, value: string | undefined) {
  const v = value?.trim();
  if (v) choices[key] = v.slice(0, 200);
}

export type CustomAnswers = { kind: string; occasion?: string; qty: number; color?: string; dedication?: string; targetDate?: string; note?: string };

export function customRequestItem(a: CustomAnswers): InquiryItem {
  const choices: Record<string, string> = {};
  put(choices, "מה", a.kind);
  put(choices, "אירוע", a.occasion);
  put(choices, "גוון", a.color);
  put(choices, "הקדשה", a.dedication ? quoteText(a.dedication) : undefined);
  put(choices, "תאריך יעד", a.targetDate ? displayDate(a.targetDate) : undefined);
  put(choices, "הערה", a.note);
  return { productName: "הזמנה אישית", choices, qty: clampQty(a.qty) };
}

export type EventAnswers = { eventType: string; qty: number; date?: string; budget?: string; note?: string };

export function eventRequestItem(a: EventAnswers): InquiryItem {
  const choices: Record<string, string> = {};
  put(choices, "סוג האירוע", a.eventType);
  put(choices, "תאריך", a.date ? displayDate(a.date) : undefined);
  const budget = a.budget ? Math.floor(Number(a.budget)) : NaN;
  put(choices, "תקציב לפריט", Number.isFinite(budget) && budget > 0 ? `עד ₪${budget}` : undefined);
  put(choices, "הערה", a.note);
  return { productName: "הזמנה לאירוע", choices, qty: clampQty(a.qty) };
}
