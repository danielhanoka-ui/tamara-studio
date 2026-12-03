/**
 * Site notices from settings (T113). Pure, so the wording and the date logic are unit tested. They update
 * from settings within the catalog cache minute, without a deploy.
 */
import type { Settings } from "@/core/schemas";

/** "2027-03-12" → "12.3", as in docs/01 section 1.8. */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}.${m}`;
}

/** Today's date in Israel as YYYY-MM-DD. */
export function todayInIsrael(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** The vacation line, or null. A break whose end date has passed is not announced any more. */
export function vacationNotice(settings: Pick<Settings, "vacation">, today: string = todayInIsrael()): string | null {
  const v = settings.vacation;
  if (!v.active) return null;
  if (v.until && v.until < today) return null;
  if (v.message?.trim()) return v.message.trim();
  return v.until ? `הסטודיו בהפסקה עד ${shortDate(v.until)}. אפשר לכתוב לי, ואחזור כשאשוב` : "הסטודיו בהפסקה קצרה. אפשר לכתוב לי, ואחזור כשאשוב";
}

/**
 * Monthly capacity for custom work, shown on the custom-order and events pages. It states the limit
 * Tamara set; it never claims how many places are left, since nothing counts them yet.
 */
export function capacityNotice(settings: Pick<Settings, "monthlyCapacity">): string | null {
  const n = settings.monthlyCapacity;
  if (!n) return null;
  return n === 1 ? "אני מקבלת הזמנה אישית אחת בחודש, כדי לתת לה את כל הזמן שהיא צריכה" : `אני מקבלת עד ${n} הזמנות אישיות בחודש, כדי לתת לכל אחת את הזמן שלה`;
}
