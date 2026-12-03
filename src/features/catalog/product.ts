/**
 * Product-page decisions (docs/01 section 1.6, "עמוד מוצר"). Pure functions, safe on server and client.
 */
import { formatPrice } from "@/core/format";
import type { Customization, InquiryItem, Material, Price, Product } from "@/core/schemas";

/** Price line with VAT, or the quote wording from docs/01 section 1.8. */
export function priceLine(price: Price): string {
  if (price.mode === "quote") return "מחיר לפי התאמה, אשמח לתת הצעה";
  return `${formatPrice(price)}, כולל מע״מ`;
}

/**
 * The colours a visitor may choose: the product's colours that the materials board says are available
 * now, in board order. `available` is the result of listAvailableMaterials().
 */
export function colorOptions(product: Pick<Product, "materialIds">, available: Material[]): Material[] {
  const allowed = new Set(product.materialIds);
  return available.filter((m) => m.available && allowed.has(m.id));
}

/** A dedication or name travels in the message inside Hebrew quotation marks, as in docs/01 section 1.7. */
export function quoteText(text: string): string {
  const t = text.trim();
  return t ? `״${t.replace(/^[״"]+|[״"]+$/g, "")}״` : "";
}

/** Display value of one choice, as it should read in the WhatsApp message and on the inquiry page. */
export function choiceDisplay(c: Pick<Customization, "type">, raw: string, colors: Material[]): string {
  const v = raw.trim();
  if (!v) return "";
  if (c.type === "color") return colors.find((m) => m.id === v)?.name ?? "";
  if (c.type === "text") return quoteText(v);
  return v;
}

/** The inquiry item for the visitor's current choices. Empty choices are left out. */
export function inquiryItemFor(
  product: Pick<Product, "id" | "name" | "slug" | "customizations">,
  raw: Record<string, string>,
  colors: Material[],
): InquiryItem {
  const choices: Record<string, string> = {};
  for (const c of product.customizations) {
    if (c.type === "image") continue;
    const display = choiceDisplay(c, raw[c.key] ?? "", colors);
    if (display) choices[c.key.slice(0, 40)] = display.slice(0, 200);
  }
  return { productId: product.id, productName: product.name, productSlug: product.slug, choices, qty: 1 };
}

/** Other items that share a category, the closest first (most shared categories, then catalog order). */
export function relatedProducts(product: Product, all: Product[], limit = 4): Product[] {
  const mine = new Set(product.categoryIds);
  return all
    .filter((p) => p.id !== product.id)
    .map((p) => ({ p, shared: p.categoryIds.filter((c) => mine.has(c)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || a.p.sort - b.p.sort)
    .slice(0, limit)
    .map((x) => x.p);
}

/** Default care text per material (docs/09 section 9.7) when the product has none of its own. */
export function careText(product: Pick<Product, "care" | "material" | "type">): string {
  if (product.care) return product.care;
  if (product.type === "printful") return "הוראות הטיפול מצורפות למוצר.";
  const m = product.material ?? "";
  const parts: string[] = [];
  if (m.includes("אפוקסי")) parts.push("אפוקסי: ניגוב במטלית לחה ורכה. בלי מדיח, מיקרוגל, סיר חם, שמש ישירה ממושכת או חומרי ניקוי שורטים.");
  if (m.includes("גבס")) parts.push("גבס: ניקוי אבק במטלית יבשה. בלי השריה במים, בלי הנחה בחוץ, ובזהירות מנפילה.");
  return parts.length ? parts.join(" ") : "אשמח להסביר איך שומרים על הפריט, בשיחה.";
}

/**
 * The epoxy food-contact line for the product page (docs/legal/05 section 4, matching the terms, section 8.2).
 * The terms allow an exception only when the product page says so explicitly; there is no such field yet, so
 * every epoxy item carries the line.
 */
export function foodContactNote(product: Pick<Product, "material" | "type">): string | null {
  if (product.type === "printful") return null;
  return (product.material ?? "").includes("אפוקסי") ? "לא מיועד למגע ישיר עם מזון, לחום, למיקרוגל או למדיח." : null;
}

/** What can be adjusted, in words, for the details accordion. */
export function customizationSummary(product: Pick<Product, "customizations">, colors: Material[]): string[] {
  return product.customizations.map((c) => {
    const extra = c.priceDelta ? ` (תוספת ₪${c.priceDelta})` : "";
    switch (c.type) {
      case "color":
        return colors.length ? `${c.label}: ${colors.length} גוונים מלוח הגוונים${extra}` : `${c.label}: בתיאום${extra}`;
      case "text":
        return `${c.label}: עד ${c.maxLength ?? 24} תווים${extra}`;
      case "choice":
        return `${c.label}: ${(c.options ?? []).join(", ")}${extra}`;
      case "image":
        return `${c.label}: שולחים לי תמונה בוואטסאפ${extra}`;
      case "number":
        return `${c.label}${extra}`;
    }
  });
}
