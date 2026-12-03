import type { Metadata } from "next";
import { CatalogPage } from "@/features/catalog/CatalogPage";
import type { SearchParams } from "@/features/catalog/filters";
import { breadcrumbJsonLd, JsonLd, pageMetadata } from "@/features/seo";

export const metadata: Metadata = pageMetadata({
  title: "כל העבודות",
  description: "מגשים, תחתיות, אגרטלים, יודאיקה ומתנות מאפוקסי ומגבס, בעבודת יד ובהתאמה אישית.",
  path: "/shop",
});

const crumbs = [
  { name: "דף הבית", path: "/" },
  { name: "כל העבודות", path: "/shop" },
];

/**
 * Filters live in the URL, so this page renders per request; its reads come from the 60-second catalog
 * cache, and the CDN header for it is set in next.config.ts (docs/06 section 6.4).
 */
export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <CatalogPage basePath="/shop" searchParams={await searchParams} />
    </>
  );
}
