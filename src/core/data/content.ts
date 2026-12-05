import "server-only";
import { defaultContent, mergePageContent } from "@/core/content";
import { isDemoData } from "@/core/demo";
import { db } from "@/core/firebase/admin";
import { collections, type ContentPage, type PageContent } from "@/core/schemas";

/**
 * The editable copy of one public page (`content/{page}`), merged over the shipped text: a missing document or
 * field, or one that does not validate, shows the default. In demo mode there is no database: the defaults.
 * A failed read also shows the defaults rather than an error page (the copy is never essential to a request).
 */
export async function getPageContent<P extends ContentPage>(page: P): Promise<PageContent<P>> {
  if (isDemoData()) return defaultContent[page];
  try {
    const doc = await db().collection(collections.content).doc(page).get();
    const { content, invalid } = mergePageContent(page, doc.exists ? doc.data() : undefined);
    if (invalid.length) console.error(`[data] invalid content/${page} fields, defaults shown: ${invalid.join(", ")}`);
    return content;
  } catch (e) {
    console.error(`[data] content/${page} could not be read, defaults shown`, (e as { code?: unknown }).code ?? "");
    return defaultContent[page];
  }
}
