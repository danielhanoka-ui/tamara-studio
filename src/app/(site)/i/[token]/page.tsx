/**
 * The shared inquiry page (docs/01 section 1.6, "עמוד פנייה משותף"): what opens from the link in the
 * WhatsApp message, for Tamara and for the visitor. Personal: rendered per request, `no-store`, `noindex`.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { Button } from "@/components/ui/Button";
import { Plate } from "@/components/ui/Plate";
import { Subtitle } from "@/components/ui/Typography";
import { getPublishedProductsByIds, getSharedInquiry } from "@/core/data";
import type { Product } from "@/core/schemas";
import { site } from "@/core/site";
import { displayDate } from "@/features/catalog/requests";
import { productImageSrc } from "@/features/inquiry/images";
import { OwnerActionsSlot } from "@/features/inquiry/OwnerActionsSlot";
import { publicImages } from "@/features/media/product-image";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

type Params = { params: Promise<{ token: string }> };

/**
 * One Firestore read per request, shared by metadata and page. The link carries the inquiry's unguessable
 * token (`TM-4K7Q-…`), never the short code alone. Malformed tokens, unknown ones and inquiries Tamara typed in
 * herself (they never had a link) all answer 404.
 */
const load = cache(async (token: string) => {
  await connection();
  const inquiry = await getSharedInquiry(token);
  if (!inquiry) return null;
  const ids = inquiry.items.flatMap((i) => (i.productId ? [i.productId] : []));
  const products = await getPublishedProductsByIds(ids);
  return { inquiry, products };
});

function firstImage(products: Map<string, Product>, productId?: string) {
  const images = productId ? products.get(productId)?.images : undefined;
  return images ? publicImages(images)[0] : undefined;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { token } = await params;
  const data = await load(token);
  // The page itself answers 404; here only the title and noindex for the not-found view.
  if (!data) return { title: "הפנייה לא נמצאה", robots: { index: false, follow: false } };
  const { inquiry, products } = data;
  const names = inquiry.items.map((i) => i.productName).join(" · ");
  const title = inquiry.items.length === 1 ? names : `${inquiry.items.length} פריטים מהסטודיו`;
  // OG IMAGE: the first item's product photo for now. SIMULATION: when items carry a `simulationId`
  // (simulator phase), use that simulation's rendered share image here instead; docs/01 section 1.6 wants
  // the simulation itself in the chat preview. Note: the sample placeholders are SVG, which chat previews
  // do not render; real product photos (JPEG/WebP) will.
  const image = firstImage(products, inquiry.items[0]?.productId);
  const imageUrl = image ? productImageSrc(image.path) : undefined;
  return {
    title: `פנייה ${inquiry.code}`,
    description: names,
    robots: { index: false, follow: false, nocache: true },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "he_IL",
      url: `/i/${inquiry.id}`,
      title,
      description: `פנייה ${inquiry.code} · ${site.name}`,
      ...(image && imageUrl ? { images: [{ url: imageUrl, width: image.width, height: image.height, alt: image.alt }] } : {}),
    },
  };
}

export default async function InquiryPage({ params }: Params) {
  const { token } = await params;
  const data = await load(token);
  if (!data) notFound();
  const { inquiry, products } = data;
  // The custom and events flows also copy these into the item's choices; shown once, from the inquiry.
  const hidden = new Set([...(inquiry.note ? ["הערה"] : []), ...(inquiry.targetDate ? ["תאריך יעד"] : [])]);
  const created = new Intl.DateTimeFormat("he-IL", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(inquiry.createdAt));

  return (
    <>
      <WorkingHead
        title={
          <>
            פנייה <bdi dir="ltr">{inquiry.code}</bdi>
          </>
        }
        lead={
          <>
            נפתחה ב־<bdi>{created}</bdi>
          </>
        }
      />
      <WorkingBody className="flex flex-col gap-10">
        <OwnerActionsSlot inquiryId={inquiry.id} />

        <ul className="flex flex-col border-t border-line" aria-label="הפריטים בפנייה">
          {inquiry.items.map((item, idx) => {
            const image = firstImage(products, item.productId);
            const choices = Object.entries(item.choices).filter(([k, v]) => v.trim() !== "" && !hidden.has(k));
            return (
              <li key={idx} className="grid grid-cols-[6.25rem_1fr] items-start gap-x-5 border-b border-line py-6" data-testid="inquiry-item">
                <Plate image={image} aspect="4 / 5" width={100} height={125} sizes="100px" sample={false} />
                <div className="flex min-w-0 flex-col gap-3">
                  <h2 className="font-display text-lead leading-snug font-semibold text-fg">
                    {/* Linked only while the product is on the site, at its current address; a hidden or deleted one keeps its name as text. */}
                    {item.productId && products.has(item.productId) ? (
                      <Link href={`/p/${products.get(item.productId)!.slug}`} className="underline-offset-4 hover:underline">
                        {item.productName}
                      </Link>
                    ) : (
                      item.productName
                    )}
                    {item.qty > 1 ? (
                      <span className="font-body font-normal text-fg-2">
                        {" "}
                        × <bdi>{item.qty}</bdi>
                      </span>
                    ) : null}
                  </h2>
                  {image?.path.startsWith("/graphics/sample/") ? <p className="text-micro text-fg-2">תמונה לדוגמה</p> : null}
                  {choices.length ? (
                    <dl className="flex flex-col">
                      {choices.map(([k, v]) => (
                        <div key={k} className="grid grid-cols-[minmax(4.5rem,auto)_1fr] gap-x-4 border-t border-line py-2 first:border-t-0 first:pt-0">
                          <dt className="text-small text-fg-2">{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>

        {inquiry.note || inquiry.targetDate ? (
          <dl className="flex flex-col border-t border-line" data-testid="inquiry-details">
            {inquiry.targetDate ? (
              <div className="grid grid-cols-[7rem_1fr] gap-x-4 border-b border-line py-3">
                <dt className="text-fg-2">תאריך יעד</dt>
                <dd>
                  <bdi>{displayDate(inquiry.targetDate)}</bdi>
                </dd>
              </div>
            ) : null}
            {inquiry.note ? (
              <div className="grid grid-cols-[7rem_1fr] gap-x-4 border-b border-line py-3">
                <dt className="text-fg-2">הערה</dt>
                <dd className="whitespace-pre-line">{inquiry.note}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        <section aria-labelledby="next-steps" className="flex flex-col gap-3">
          <Subtitle as="h2" id="next-steps">
            מה קורה עכשיו
          </Subtitle>
          <ol className="list-decimal space-y-1 ps-5 text-fg-2">
            <li>אני בודקת זמינות.</li>
            <li>חוזרת אליכם עם מחיר וזמן הכנה.</li>
            <li>מתאמים יחד תשלום ומסירה.</li>
          </ol>
        </section>

        <Button href="/shop" variant="ghost" className="self-start">
          לקטלוג
        </Button>
      </WorkingBody>
    </>
  );
}
