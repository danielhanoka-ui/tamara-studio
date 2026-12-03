/**
 * TEMPORARY test page for the WhatsApp hand-off (e2e/inquiry*.spec.ts). Uses seeded sample products.
 * Not available in production builds. Delete once real product pages use AskOnWhatsApp and AddToListButton.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Subtitle, Title } from "@/components/ui/Typography";
import { getPublishedProductBySlug, getSettings, listPublishedProducts } from "@/core/data";
import { AskOnWhatsApp } from "@/features/inquiry/AskOnWhatsApp";
import { AddToListButton } from "@/features/inquiry/list/AddToListButton";
import { pickReplySettings } from "@/features/inquiry/reply-time";

export const metadata: Metadata = { title: "בדיקת וואטסאפ", robots: { index: false, follow: false } };

export default async function DevInquiryPage() {
  if (process.env.NODE_ENV === "production") notFound();
  await connection();
  const [tray, products, settings] = await Promise.all([getPublishedProductBySlug("round-epoxy-tray"), listPublishedProducts(), getSettings()]);
  if (!tray) notFound();

  return (
    <main id="main" className="mx-auto flex max-w-xl flex-col gap-8 px-[var(--gutter)] py-8">
      <Title as="h1" working>
        בדיקת מסלול הוואטסאפ
      </Title>
      <section aria-labelledby="single" className="flex flex-col gap-3">
        <Subtitle as="h2" id="single">
          {tray.name}
        </Subtitle>
        <AskOnWhatsApp
          source="product"
          reply={pickReplySettings(settings)}
          items={[{ productId: tray.id, productName: tray.name, productSlug: tray.slug, choices: { גוון: "כחול ים עם עלי זהב", הקדשה: "״משפחת כהן״" }, qty: 1 }]}
        />
      </section>
      <section aria-labelledby="hearts" className="flex flex-col gap-3">
        <Subtitle as="h2" id="hearts">
          שמירה ברשימה
        </Subtitle>
        <ul className="flex flex-col border-t border-line">
          {products.slice(0, 3).map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <span>{p.name}</span>
              <AddToListButton
                product={{ id: p.id, slug: p.slug, name: p.name, image: p.images[0] ? { path: p.images[0].path, alt: p.images[0].alt } : undefined }}
                choices={p.customizations.some((c) => c.key === "גוון") ? { גוון: "ירוק מרווה" } : {}}
              />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
