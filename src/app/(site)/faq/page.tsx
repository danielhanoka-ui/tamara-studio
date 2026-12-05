import type { Metadata } from "next";
import { Accordion } from "@/components/ui/Accordion";
import { Band } from "@/components/ui/Band";
import { Button } from "@/components/ui/Button";
import { studioChatHref } from "@/components/site/links";
import { PageTitle } from "@/content/PageHead";
import { getContent } from "@/features/content/data";
import { bidi, Paragraphs } from "@/features/content/PlainText";
import { faqPage } from "@/features/content/faq";
import { JsonLd } from "@/features/seo";

export const metadata: Metadata = {
  title: "שאלות נפוצות",
  description: "שאלות נפוצות על הכנת הפריטים, הגוונים, ההזמנה בהתאמה אישית, התשלום והמשלוח.",
};

/** Rendered on request from the 60-second content cache; the admin clears it when Tamara saves (T109). */
export const revalidate = 60;

/**
 * A service page: the title in the narrow column, the questions as native details rows between hairlines in the
 * wide one (a 5/7 split from 60rem). No picture. Works without JavaScript. Only questions Tamara has answered in
 * the admin are shown, and only those go into the FAQPage structured data; with none answered yet, one line
 * points to WhatsApp instead.
 */
export default async function FaqPage() {
  const { answered, jsonLd } = faqPage((await getContent("faq")).items);
  return (
    <Band ground="paper" padded={false} className="pt-[clamp(2.5rem,7vw,7rem)] pb-[var(--section)]">
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
      <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-8 main:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] main:items-start">
        <PageTitle>שאלות נפוצות</PageTitle>
        {answered.length ? (
          <Accordion
            items={answered.map((q) => ({ id: `faq-${q.id}`, title: bidi(q.question), content: <Paragraphs text={q.answer} /> }))}
            className="border-t-[1.5px] border-t-fg"
          />
        ) : (
          <div className="flex flex-col items-start gap-6 border-t-[1.5px] border-fg pt-6" data-testid="faq-empty">
            <p className="max-w-[34em] text-lead leading-[1.6] text-fg">התשובות לשאלות הנפוצות בדרך. בינתיים אפשר לשאול אותי ישירות, ואני עונה אישית.</p>
            <Button href={studioChatHref} variant="whatsapp">
              לכתוב לי בוואטסאפ
            </Button>
          </div>
        )}
      </div>
    </Band>
  );
}
