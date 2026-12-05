/**
 * Editable site copy for public pages, through src/core/data, with the same 60-second server cache as the
 * catalog (src/features/catalog/data.ts). Saving in the admin ("תוכן האתר") clears the page's tag through
 * /api/admin/revalidate, so the change shows at once; the minute is the upper bound if that call is lost.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import { getPageContent } from "@/core/data";
import type { ContentPage, PageContent } from "@/core/schemas";

export const CONTENT_REVALIDATE_SECONDS = 60;

/** For revalidateTag() when Tamara saves a page's copy (src/features/catalog/revalidate.ts). */
export const contentTag = (page: ContentPage) => `content:${page}`;

const opts = (page: ContentPage) => ({ revalidate: CONTENT_REVALIDATE_SECONDS, tags: [contentTag(page)] });

const loaders: { [P in ContentPage]: () => Promise<PageContent<P>> } = {
  home: unstable_cache(() => getPageContent("home"), ["content:home"], opts("home")),
  about: unstable_cache(() => getPageContent("about"), ["content:about"], opts("about")),
  faq: unstable_cache(() => getPageContent("faq"), ["content:faq"], opts("faq")),
  care: unstable_cache(() => getPageContent("care"), ["content:care"], opts("care")),
};

/** As for the catalog: never read the database during `next build`; such pages render on their first request. */
const building = process.env.NEXT_PHASE === "phase-production-build";

async function load<P extends ContentPage>(page: P): Promise<PageContent<P>> {
  if (building) await connection();
  return (loaders[page] as () => Promise<PageContent<P>>)();
}

/** One page's copy. `react.cache` shares one read between the layout, metadata and page of the same request. */
export const getContent = cache(load) as typeof load;
