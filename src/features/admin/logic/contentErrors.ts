/**
 * Validation messages for "תוכן האתר": every schema issue of every page becomes one entry with the id of the
 * field to fix and a sentence in Hebrew, for the field itself and the error summary. Pure; unit-tested.
 */
import { contentLimits, contentSchemas, type ContentPage, type SiteContent } from "@/core/schemas";
import { contentPages } from "@/core/content";

export const pageTitle: Record<ContentPage, string> = { home: "דף הבית", about: "הסיפור שלי", faq: "שאלות נפוצות", care: "טיפול ושמירה" };

/** The element id of a field: `content-about-story`, `content-faq-<itemId>-answer`, or a list's fieldset. */
export function contentFieldId(page: ContentPage, key: string, itemId?: string, sub?: string): string {
  return ["content", page, itemId ? `${key}-${itemId}` : key, sub].filter(Boolean).join("-");
}

const fieldName: Record<string, string> = {
  heroTitle: "הכותרת הראשית",
  heroOffer: "המשפט שמתחת לכותרת",
  meetTitle: "הכותרת בפס עליי",
  meetText: "כמה מילים עליי",
  meetClosing: "שורת הסיום בפס עליי",
  story: "הסיפור",
  materials: "החומרים",
  "materials.name": "שם החומר",
  "materials.text": "כמה מילים על החומר",
  items: "השאלות",
  "items.question": "השאלה",
  "items.answer": "התשובה",
  rows: "טבלת הטיפול",
  "rows.material": "החומר",
  "rows.yes": "מה כן",
  "rows.no": "מה לא",
  foodContact: "מגע עם מזון",
};

const itemWord: Record<string, string> = { materials: "חומר", items: "שאלה", rows: "שורה" };

type Issue = { code: string; maximum?: unknown; message?: string; origin?: string };

function sentence(issue: Issue): string {
  if (issue.code === "too_small") return "צריך למלא את השדה";
  if (issue.code === "too_big") return issue.origin === "array" ? `אפשר עד ${String(issue.maximum)}` : `ארוך מדי: עד ${String(issue.maximum)} תווים`;
  if (issue.message === "too many lines") return `עד ${contentLimits.heroTitleLines} שורות`;
  return "יש כאן משהו שלא נראה תקין";
}

export type ContentError = { page: ContentPage; fieldId: string; label: string; message: string };

export function contentErrors(content: SiteContent): ContentError[] {
  const out: ContentError[] = [];
  for (const page of contentPages) {
    const r = contentSchemas[page].safeParse(content[page]);
    if (r.success) continue;
    for (const issue of r.error.issues) {
      const [key, index, sub] = issue.path as [string, number | undefined, string | undefined];
      const list = (content[page] as Record<string, unknown>)[key];
      const item = Array.isArray(list) && typeof index === "number" ? (list[index] as { id?: string } | undefined) : undefined;
      const fieldId = item?.id && sub ? contentFieldId(page, key, item.id, sub) : contentFieldId(page, key);
      const where = item && sub ? `${itemWord[key] ?? ""} ${index! + 1}, ${fieldName[`${key}.${sub}`] ?? sub}` : (fieldName[key] ?? key);
      const message = sentence(issue as unknown as Issue);
      if (out.some((e) => e.fieldId === fieldId)) continue;
      out.push({ page, fieldId, label: `${pageTitle[page]}, ${where}`, message });
    }
  }
  return out;
}
