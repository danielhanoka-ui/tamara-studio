import type { Metadata } from "next";
import { Hero } from "@/components/site/home/Hero";
import { CatalogueBand, ClosingBand, GiftOccasions, HowItWorks, MeetTamara, Questions, TrustStrip } from "@/components/site/home/sections";
import { site } from "@/core/site";
import { getCatalogCategories, getCatalogProducts, getSiteSettings } from "@/features/catalog/data";
import { getContent } from "@/features/content/data";
import { JsonLd, localBusinessJsonLd, pageMetadata } from "@/features/seo";

export const metadata: Metadata = pageMetadata({ title: { absolute: site.name }, description: site.description, path: "/" });

/**
 * Rendered on request from the 60-second catalog and content caches (docs/06 section 6.4); never prerendered at
 * build. The hero, "who is behind it" and the questions come from the admin's "תוכן האתר".
 */
export const revalidate = 60;

/**
 * Home (docs/01 section 1.6), composed band by band in buying order (docs/design/00 section 10.2): what it is and
 * the action; what you get; how it works; what is offered; who is behind it; gifts; the closing band; questions.
 * Not yet here: "try a colour" (simulator phase) and reviews (shown only once real ones exist).
 */
export default async function HomePage() {
  const [products, categories, settings, home, faq] = await Promise.all([getCatalogProducts(), getCatalogCategories(), getSiteSettings(), getContent("home"), getContent("faq")]);
  const { instagram, tiktok, whatsappChannel } = settings.social;
  const inCategory = (id: string) => products.filter((p) => p.categoryIds.includes(id));
  const homeDecor = inCategory("home-decor")
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.sort - b.sort)
    .slice(0, 6);
  const judaica = inCategory("judaica");
  const recent = [...products].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.sort - b.sort);

  return (
    <>
      <JsonLd data={localBusinessJsonLd({ sameAs: [instagram, tiktok, whatsappChannel].filter((u): u is string => Boolean(u)) })} />
      <Hero content={home} />
      <TrustStrip />
      <HowItWorks />
      <CatalogueBand homeDecor={homeDecor} judaica={judaica} judaicaBlurb={categories.find((c) => c.id === "judaica")?.blurb} />
      <MeetTamara recent={recent} content={home} />
      <GiftOccasions />
      <ClosingBand />
      <Questions items={faq.items} />
    </>
  );
}
