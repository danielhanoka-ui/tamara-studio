/**
 * Editable site copy: merging a stored `content/{page}` document over the shipped defaults, what to store
 * when Tamara saves, and the FAQ rule. Pure; used by the server (src/core/data/content.ts), the admin and tests.
 */
import { defaultContent } from "@/content/site-content";
import { ContentPage, contentSchemas, type FaqItem, type PageContent } from "@/core/schemas";

export { defaultContent };

export const contentPages = ContentPage.options;

/** The public pages that show each document's text. The home page also shows the first answered questions. */
export const contentPaths: Record<ContentPage, readonly string[]> = {
  home: ["/"],
  about: ["/about"],
  faq: ["/faq", "/"],
  care: ["/care"],
};

/** The page in the site to open from the admin ("לראות באתר"). */
export const contentHref: Record<ContentPage, string> = { home: "/", about: "/about", faq: "/faq", care: "/care" };

type Shape = Record<string, { safeParse: (v: unknown) => { success: boolean; data?: unknown } }>;

function shapeOf(page: ContentPage): Shape {
  return contentSchemas[page].shape as unknown as Shape;
}

/**
 * The page's copy: each stored field that validates, and the default for every field that is missing or does
 * not. Field by field, so one bad field never takes Tamara's other edits down with it. `invalid` lists the
 * fields that were present but did not validate (for a log line; never their content).
 */
export function mergePageContent<P extends ContentPage>(page: P, stored: unknown): { content: PageContent<P>; invalid: string[] } {
  const defaults = defaultContent[page] as Record<string, unknown>;
  const raw = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  const shape = shapeOf(page);
  const out: Record<string, unknown> = {};
  const invalid: string[] = [];
  for (const key of Object.keys(defaults)) {
    if (raw[key] === undefined) {
      out[key] = defaults[key];
      continue;
    }
    const r = shape[key]!.safeParse(raw[key]);
    if (r.success) out[key] = r.data;
    else {
      out[key] = defaults[key];
      invalid.push(key);
    }
  }
  return { content: out as PageContent<P>, invalid };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What to store for a page: only the fields that differ from the defaults. A field put back to its original
 * text is removed, so it follows the shipped copy again.
 */
export function contentOverrides<P extends ContentPage>(page: P, value: PageContent<P>): Partial<PageContent<P>> {
  const defaults = defaultContent[page] as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (key in defaults && !same(v, defaults[key])) out[key] = v;
  }
  return out as Partial<PageContent<P>>;
}

/** Field names that differ between two versions of a page (for the change log; never the text itself). */
export function changedContentFields<P extends ContentPage>(page: P, before: PageContent<P>, after: PageContent<P>): string[] {
  const b = before as Record<string, unknown>;
  const a = after as Record<string, unknown>;
  return Object.keys(defaultContent[page]).filter((k) => !same(b[k], a[k]));
}

/** Whether a field still holds the shipped text (the admin offers "back to the original" otherwise). */
export function isDefaultField<P extends ContentPage>(page: P, key: keyof PageContent<P>, value: unknown): boolean {
  return same(value, (defaultContent[page] as Record<string, unknown>)[key as string]);
}

/** The questions the site shows: those with both a question and an answer, in Tamara's order. */
export function answeredFaq(items: readonly FaqItem[]): FaqItem[] {
  return items.filter((i) => i.question.trim() !== "" && i.answer.trim() !== "");
}

/** A text's paragraphs: separated by a blank line. Single line breaks stay inside the paragraph. */
export function paragraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** A text's non-empty lines (the hero statement sets each on its own line). */
export function lines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
