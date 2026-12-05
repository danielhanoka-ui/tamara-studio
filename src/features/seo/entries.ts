/** Pure builders for sitemap.xml and robots.txt, so the rules can be tested without Firestore. */
import type { MetadataRoute } from "next";
import type { Category, Product } from "@/core/schemas";
import { isIndexingEnabled } from "./indexing";
import { absoluteUrl } from "./jsonld";

/**
 * Pages that are never crawled. Legal pages (/terms, /returns, /privacy, /accessibility) are drafts until a
 * lawyer has approved them; they are simply not in the sitemap and carry `noindex` themselves.
 */
export const DISALLOWED_PATHS = ["/admin", "/api", "/dev", "/i/", "/o/", "/list"] as const;

export function sitemapEntries(input: { products: readonly Product[]; categories: readonly Category[]; base?: string }): MetadataRoute.Sitemap {
  const url = (p: string) => absoluteUrl(p, input.base);
  return [
    { url: url("/"), changeFrequency: "weekly", priority: 1 },
    { url: url("/shop"), changeFrequency: "weekly", priority: 0.9 },
    ...input.categories.map((c) => ({ url: url(`/c/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    // Defence in depth: the data layer already returns only published products.
    ...input.products
      .filter((p) => p.status === "published")
      .map((p) => ({ url: url(`/p/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}

/**
 * robots.txt. While SITE_INDEXING is not "on" (src/features/seo/indexing.ts) every crawler is shut out of the
 * whole site. The Sitemap line is left out then: advertising URLs that robots.txt forbids only produces
 * "blocked by robots.txt" warnings in Search Console. /sitemap.xml itself still answers, with noindex headers.
 */
export function robotsRules(base?: string, indexing: boolean = isIndexingEnabled()): MetadataRoute.Robots {
  if (!indexing) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [...DISALLOWED_PATHS] }],
    sitemap: absoluteUrl("/sitemap.xml", base),
    host: absoluteUrl("/", base).replace(/\/$/, ""),
  };
}
