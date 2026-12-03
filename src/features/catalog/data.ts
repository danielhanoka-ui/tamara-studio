/**
 * Catalog reads for public pages, through src/core/data, with the 60-second server cache of docs/06
 * section 6.4. The admin clears it whenever Tamara changes something public (/api/admin/revalidate), so a
 * change shows at once; the minute is the upper bound if that call is lost.
 * `react.cache` shares one read between the layout, metadata and page of the same request.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import { getPublishedProductBySlug, getSettings, listAvailableMaterials, listCategories, listPublishedProducts } from "@/core/data";
import type { Category, Material, Product, Settings } from "@/core/schemas";
import { publicImages } from "@/features/media/product-image";

export const CATALOG_REVALIDATE_SECONDS = 60;
/** For revalidateTag() when the admin changes the catalog (src/features/catalog/revalidate.ts). */
export const CATALOG_TAG = "catalog";

const opts = { revalidate: CATALOG_REVALIDATE_SECONDS, tags: [CATALOG_TAG] };

/**
 * Never read the database at build time. One build serves one backend, but the build machine's environment
 * is not that backend's (the preview build would bake in production data, or none). So during `next build`
 * a catalog read opts its page out of prerendering (`connection()`): pages that read the catalog are
 * rendered on their first request instead, from the 60-second data cache below. Product pages are not built
 * ahead at all (generateStaticParams returns none) and are cached per slug after their first visit.
 */
const building = process.env.NEXT_PHASE === "phase-production-build";
async function read<T>(load: () => Promise<T>): Promise<T> {
  if (building) await connection();
  return load();
}

/** Only photos the pipeline has processed are public; an upload that failed to process stays in the admin. */
const withPublicImages = (p: Product): Product => ({ ...p, images: publicImages(p.images) });

const products = unstable_cache(async () => (await listPublishedProducts()).map(withPublicImages), ["catalog:products"], opts);
const categories = unstable_cache(() => listCategories(), ["catalog:categories"], opts);
const materials = unstable_cache(() => listAvailableMaterials(), ["catalog:materials"], opts);
const settings = unstable_cache(() => getSettings(), ["catalog:settings"], opts);
const bySlug = unstable_cache(async (slug: string) => {
  const p = await getPublishedProductBySlug(slug);
  return p ? withPublicImages(p) : null;
}, ["catalog:product"], opts);

export const getCatalogProducts = cache((): Promise<Product[]> => read(products));
export const getCatalogCategories = cache((): Promise<Category[]> => read(categories));
/** Colours Tamara has now (the materials board), in board order. */
export const getAvailableColors = cache((): Promise<Material[]> => read(materials));
export const getSiteSettings = cache((): Promise<Settings> => read(settings));
export const getCatalogProduct = cache((slug: string): Promise<Product | null> => read(() => bySlug(slug)));
