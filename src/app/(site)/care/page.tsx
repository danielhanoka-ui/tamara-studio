import type { Metadata } from "next";
import { Band } from "@/components/ui/Band";
import { Prose } from "@/content/Prose";
import { PageHead } from "@/content/PageHead";
import { CareTable } from "@/features/content/CareTable";
import { getContent } from "@/features/content/data";
import { Paragraphs } from "@/features/content/PlainText";

export const metadata: Metadata = {
  title: "טיפול ושמירה",
  description: "איך מנקים ושומרים על פריטי אפוקסי וגבס מהסטודיו של תמרה.",
};

/** Rendered on request from the 60-second content cache; the admin clears it when Tamara saves (T109). */
export const revalidate = 60;

/**
 * A service page: the head with no picture, ending in a rule; the care table as fact rows that stack on phones,
 * and the food-contact sentence beneath it. Both are edited in the admin ("תוכן האתר").
 */
export default async function CarePage() {
  const { rows, foodContact } = await getContent("care");
  return (
    <>
      <PageHead title="טיפול ושמירה" rule />
      <Band ground="paper" padded={false} className="pt-2 pb-[var(--section)]">
        <div className="mx-auto max-w-[var(--container)]">
          <Prose align="start">
            {rows.length ? <CareTable rows={rows} /> : null}
            <Paragraphs text={foodContact} />
          </Prose>
        </div>
      </Band>
    </>
  );
}
