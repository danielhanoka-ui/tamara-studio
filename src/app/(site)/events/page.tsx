import type { Metadata } from "next";
import { Band } from "@/components/ui/Band";
import { Seal } from "@/components/ui/Ornaments";
import { SiteNotice } from "@/components/ui/SiteNotice";
import { Title } from "@/components/ui/Typography";
import { capacityNotice } from "@/components/site/notices";
import { PageHead } from "@/content/PageHead";
import { pickReplySettings } from "@/features/inquiry/reply-time";
import { ProductRows } from "@/features/catalog/CatalogList";
import { getCatalogProducts, getSiteSettings } from "@/features/catalog/data";
import { EventsRequest } from "@/features/catalog/EventsRequest";

export const metadata: Metadata = {
  title: "הזמנות לאירועים",
  description: "מתנות לאורחים, לעובדים בחגים ולבר ובת מצווה, ביציקת יד ובהתאמה אישית, עם חשבונית מס.",
  alternates: { canonical: "/events" },
};

/**
 * Bulk orders (docs/01 section 1.6). A marketing head with one seal, the facts as rows between hairlines, then a
 * calm working area: the short form on plain paper (no texture, no ornament, no tilt near it) and the examples as
 * rows of type beside it.
 */
export default async function EventsPage() {
  const [products, settings] = await Promise.all([getCatalogProducts(), getSiteSettings()]);
  const examples = products.filter((p) => p.categoryIds.includes("gifts")).slice(0, 4);
  const capacity = capacityNotice(settings);
  const facts = [
    { title: "מתאים לכמויות", text: "מתנות לאורחים, מתנות לעובדים בחג, מזכרות לבר ובת מצווה. כל פריט נוצק ביד." },
    { title: "שם או הקדשה על כל פריט", text: "אפשר להוסיף את שם הזוג, תאריך או מילה אישית." },
    { title: "זמן הכנה", text: "כמויות צריכות זמן ליציקה ולייבוש. כדאי לפנות מוקדם, ואת הזמן המדויק אני נותנת בשיחה." },
    { title: "חשבונית מס", text: "לכל הזמנה, גם לחברות." },
  ];
  return (
    <>
      {capacity ? (
        <SiteNotice tone="info" label="הזמנות אישיות החודש">
          {capacity}
        </SiteNotice>
      ) : null}
      <PageHead
        title="הזמנות לאירועים"
        lead="מתנות קטנות בכמות, כל אחת עשויה ביד. כותבים לי כמה פרטים, ואני חוזרת עם הצעה."
        picture={<Seal className="size-[clamp(4.5rem,9vw,7.5rem)] main:me-[12%] main:mb-4" />}
      >
        <ul className="mt-[clamp(2.5rem,5vw,4.5rem)] grid gap-x-[var(--gutter)] border-t-[1.5px] border-fg stack:grid-cols-2">
          {facts.map((f) => (
            <li key={f.title} className="flex flex-col gap-1 border-b border-line py-5">
              <h2 className="font-display text-lead leading-snug font-semibold text-fg">{f.title}</h2>
              <p className="text-body text-fg-2">{f.text}</p>
            </li>
          ))}
        </ul>
      </PageHead>

      <Band ground="paper" texture={false} padded={false} className="pt-[clamp(2.5rem,5vw,5rem)] pb-[var(--section)]">
        <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-16 main:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <section aria-labelledby="events-form" className="min-w-0 border-t-[1.5px] border-fg pt-6">
            <Title id="events-form" working>
              ספרו לי על האירוע
            </Title>
            <div className="mt-8 max-w-[36rem]">
              <EventsRequest reply={pickReplySettings(settings)} />
            </div>
          </section>
          {examples.length ? (
            <section aria-labelledby="examples" className="min-w-0 border-t-[1.5px] border-fg pt-6">
              <h2 id="examples" className="font-display text-subtitle leading-[1.25] font-semibold text-fg">
                דוגמאות
              </h2>
              {/* Beside the form, so the plates stand straight: no tilt near fields. */}
              <ProductRows products={examples} labelledBy="examples" lean={false} className="mt-4" />
            </section>
          ) : null}
        </div>
      </Band>
    </>
  );
}
