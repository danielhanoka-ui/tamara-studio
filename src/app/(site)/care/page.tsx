import type { Metadata } from "next";
import { Band } from "@/components/ui/Band";
import { Blocks, Prose } from "@/content/Prose";
import { PageHead } from "@/content/PageHead";
import { careHead, careRows, foodContactSentence } from "@/content/care";

export const metadata: Metadata = {
  title: "טיפול ושמירה",
  description: "איך מנקים ושומרים על פריטי אפוקסי וגבס מהסטודיו של תמרה.",
};

/** A service page: the head with no picture, ending in a rule; the care table as fact rows that stack on phones. */
export default function CarePage() {
  return (
    <>
      <PageHead title="טיפול ושמירה" rule />
      <Band ground="paper" padded={false} className="pt-2 pb-[var(--section)]">
        <div className="mx-auto max-w-[var(--container)]">
          <Prose align="start">
            <Blocks blocks={[{ k: "table", head: careHead, rows: careRows }, { k: "p", x: foodContactSentence }]} />
          </Prose>
        </div>
      </Band>
    </>
  );
}
