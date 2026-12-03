import type { Metadata } from "next";
import { Band } from "@/components/ui/Band";
import { Blocks, Prose } from "@/content/Prose";
import { PageHead } from "@/content/PageHead";
import { deliveryDoc } from "@/content/delivery-doc";

export const metadata: Metadata = {
  title: deliveryDoc.title,
  description: "איסוף עצמי בחדרה בתיאום מראש, משלוח לכל הארץ ואמצעי התשלום שמקבלים בסטודיו.",
};

/** A service page: the head with no picture, ending in a rule; the clauses as long-form text. */
export default function DeliveryPage() {
  return (
    <>
      <PageHead title={deliveryDoc.title} rule />
      <Band ground="paper" padded={false} className="pt-2 pb-[var(--section)]">
        <div className="mx-auto max-w-[var(--container)]">
          <Prose align="start">
            <Blocks blocks={deliveryDoc.blocks} />
          </Prose>
        </div>
      </Band>
    </>
  );
}
