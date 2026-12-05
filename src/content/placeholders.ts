import type { Settings } from "@/core/schemas";

/**
 * The `[placeholder]` slots of the legal texts that Tamara fills in the admin settings. Prose renders a known
 * placeholder that has a value as plain text; an unknown one, or one whose setting is empty, keeps the dashed
 * "unconfirmed" outline. Pure: used by the public pages on the server and by the admin settings screen.
 *
 * `label` is the name of the matching field in the admin (src/features/admin/screens/SettingsScreen.tsx).
 */
export type PlaceholderValues = Readonly<Record<string, string>>;

type Slot = { token: string; label: string; value: (s: Settings) => string | undefined };

const shekel = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 2 });
const longDate = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const text = (v: string | undefined) => (v?.trim() ? v.trim() : undefined);

/** The shipping cost as the legal texts state it: "₪30", like the product page, and "ללא תשלום" for 0. */
export function formatShippingCost(cost: number | null | undefined): string | undefined {
  if (cost == null || !Number.isFinite(cost) || cost < 0) return undefined;
  return cost === 0 ? "ללא תשלום" : `₪${shekel.format(cost)}`;
}

/**
 * The delivery time as typed in settings ("3–5 ימי עסקים"). A bare number or range ("3–5") gets "ימי עסקים"
 * added, so the sentence "זמן אספקה משוער: […]" reads correctly either way.
 */
export function formatShippingDays(daysText: string | undefined): string | undefined {
  const v = text(daysText);
  if (!v) return undefined;
  return /^\d+(?:\s*[–-]\s*\d+)?$/.test(v) ? `${v} ימי עסקים` : v;
}

/** A calendar date (YYYY-MM-DD) in words: "1 בדצמבר 2026". */
export function formatLegalDate(iso: string | undefined): string | undefined {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? undefined : longDate.format(d);
}

export function formatDepositPercent(percent: number | null | undefined): string | undefined {
  if (percent == null || !Number.isFinite(percent) || percent < 0 || percent > 100) return undefined;
  return `${shekel.format(percent)}%`;
}

export const legalSlots: readonly Slot[] = [
  { token: "שם העוסק המלא", label: "שם העסק הרשום", value: (s) => text(s.business.legalName) },
  { token: "מספר עוסק מורשה", label: "מספר עוסק", value: (s) => text(s.business.taxId) },
  { token: "כתובת למשלוח דואר", label: "כתובת למשלוח דואר", value: (s) => text(s.business.postalAddress) },
  { token: "עלות משלוח", label: "עלות משלוח", value: (s) => formatShippingCost(s.shipping.cost) },
  { token: "ימי אספקה", label: "זמן משלוח", value: (s) => formatShippingDays(s.shipping.daysText) },
  { token: "שיעור מקדמה", label: "שיעור מקדמה", value: (s) => formatDepositPercent(s.legal.depositPercent) },
  { token: "תאריך בדיקה", label: "תאריך בדיקת הנגישות", value: (s) => formatLegalDate(s.legal.auditDate) },
  { token: "שם הבודק", label: "מי בדק את הנגישות", value: (s) => text(s.legal.auditorName) },
  { token: "תאריך עדכון", label: "תאריך עדכון הנוסחים", value: (s) => formatLegalDate(s.legal.updatedDate) },
];

/** Placeholder text (without the brackets) → the value to show, for every slot whose setting is filled. */
export function placeholderValues(settings: Settings): PlaceholderValues {
  const out: Record<string, string> = {};
  for (const slot of legalSlots) {
    const v = slot.value(settings);
    if (v) out[slot.token] = v;
  }
  return out;
}

/** The admin labels of the slots that are still empty, in the order the settings screen shows them. */
export function missingPlaceholders(settings: Settings): string[] {
  return legalSlots.filter((slot) => !slot.value(settings)).map((slot) => slot.label);
}

/** The value for `[token]`, or undefined when it is unknown or empty (the caller keeps it marked). */
export function resolvePlaceholder(bracketed: string, values: PlaceholderValues | undefined): string | undefined {
  if (!values || !bracketed.startsWith("[") || !bracketed.endsWith("]")) return undefined;
  const v = values[bracketed.slice(1, -1).trim()];
  return v?.trim() ? v : undefined;
}

/** True until Tamara confirms in the admin that a lawyer approved the texts. */
export const isLegalDraft = (settings: Settings): boolean => !settings.legal.approved;

const DRAFT_SUFFIX = " טיוטה, ממתינה לאישור עורך דין.";

/** A legal page's meta description, with the draft wording while the texts are unapproved. */
export function legalDescription(base: string, settings: Settings): string {
  return isLegalDraft(settings) ? `${base}${DRAFT_SUFFIX}` : base;
}
