import { answeredFaq } from "@/core/content";
import type { FaqItem } from "@/core/schemas";
import { faqJsonLd, type JsonLdObject } from "@/features/seo";

/**
 * What /faq shows: the answered questions, and the FAQPage structured data built from exactly those (none when
 * nothing is answered), so search engines never see a question the page does not show.
 */
export function faqPage(items: readonly FaqItem[]): { answered: FaqItem[]; jsonLd: JsonLdObject | null } {
  const answered = answeredFaq(items);
  return { answered, jsonLd: answered.length ? faqJsonLd(answered.map((q) => ({ question: q.question, answer: q.answer }))) : null };
}
