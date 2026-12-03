import type { Availability, Price } from "@/core/schemas";

const shekel = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 0 });

/** Prices always include VAT (docs/legal/01-terms.md section 5.1). */
export function formatPrice(price: Price): string {
  if (price.mode === "quote") return "מחיר לפי התאמה";
  const amount = `₪${shekel.format(price.amount)}`;
  return price.mode === "from" ? `החל מ־${amount}` : amount;
}

export function formatAvailability(a: Availability): string {
  switch (a.mode) {
    case "in_stock":
      return a.qty > 0 ? "מוכן למסירה" : "אזל כרגע";
    case "made_to_order":
      return `בהכנה לפי הזמנה, כ־${a.leadDays} ימי עבודה`;
    case "one_of_a_kind":
      return a.sold ? "נמכר" : "פריט יחיד";
  }
}

export const productTypeLabel = {
  handmade: "תמרה מכינה בעצמה",
  supplied: "תמרה מספקת",
  printful: "מודפס לפי הזמנה, מיוצר ונשלח ע״י Printful",
} as const;
