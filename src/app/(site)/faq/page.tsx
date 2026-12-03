import type { Metadata } from "next";
import { Accordion } from "@/components/ui/Accordion";
import { Band } from "@/components/ui/Band";
import { PageTitle } from "@/content/PageHead";
import { faqPlaceholderAnswer, faqQuestions } from "@/content/faq";

export const metadata: Metadata = {
  title: "שאלות נפוצות",
  description: "שאלות נפוצות על הכנת הפריטים, הגוונים, ההזמנה בהתאמה אישית, התשלום והמשלוח.",
};

/**
 * A service page: the title in the narrow column, the questions as native details rows between hairlines in the
 * wide one (a 5/7 split from 60rem). No picture. Works without JavaScript.
 */
export default function FaqPage() {
  return (
    <Band ground="paper" padded={false} className="pt-[clamp(2.5rem,7vw,7rem)] pb-[var(--section)]">
      <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-8 main:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] main:items-start">
        <PageTitle>שאלות נפוצות</PageTitle>
        <Accordion
          items={faqQuestions.map((q, i) => ({ id: `q-${i + 1}`, title: q, content: <p>{faqPlaceholderAnswer}</p> }))}
          className="border-t-[1.5px] border-t-fg"
        />
      </div>
    </Band>
  );
}
