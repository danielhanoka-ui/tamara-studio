import type { MetadataRoute } from "next";
import { listCategories, listPublishedProducts } from "@/core/data";
import { sitemapEntries } from "@/features/seo/entries";

// Built from Firestore on request (nothing to read at build time).
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const [products, categories] = await Promise.all([listPublishedProducts(), listCategories()]);
    return sitemapEntries({ products, categories });
  } catch (e) {
    console.error("[sitemap] catalog unavailable", e instanceof Error ? e.name : "unknown");
    return sitemapEntries({ products: [], categories: [] });
  }
}
