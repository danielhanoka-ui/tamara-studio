/**
 * Editable site copy (T109): one document per public page in `content/{page}`. Every field is optional in the
 * stored document: a missing field means "the text the site shipped with" (src/content/defaults.ts), so the
 * site looks the same until Tamara edits, and a reset simply removes the field. Merging is in src/core/content.ts.
 *
 * All text is plain: no HTML and no markup. A blank line starts a new paragraph. Control characters and the
 * invisible direction-override marks some apps paste are removed, so pasted text cannot reorder the page.
 */
import { z } from "zod";

// C0/C1 controls except tab and newline, and the bidi embedding/override/isolate characters.
const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩]/g;

/** Plain text up to `max` characters: line endings unified, controls removed, spaces at both ends trimmed. */
export const plainText = (max: number) =>
  z
    .string()
    .overwrite((v) => v.replace(/\r\n?/g, "\n").replace(INVISIBLE, "").replace(/\n{3,}/g, "\n\n"))
    .trim()
    .max(max);

/** Plain text that must not be empty. */
const required = (max: number) => plainText(max).min(1);

/** Ids of list items (FAQ questions, materials, care rows), so a list can be reordered without losing focus. */
const itemId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

const uniqueIds = (items: Array<{ id: string }>) => new Set(items.map((i) => i.id)).size === items.length;

export const ContentPage = z.enum(["home", "about", "faq", "care"]);

/** Limits shared by the schema and the admin's input fields. */
export const contentLimits = {
  heroTitle: 60,
  heroTitleLines: 3,
  heroOffer: 140,
  meetTitle: 40,
  meetText: 300,
  meetClosing: 60,
  story: 2000,
  materials: 8,
  materialName: 40,
  materialText: 240,
  faqItems: 40,
  question: 160,
  answer: 1500,
  careRows: 8,
  careMaterial: 40,
  careCell: 240,
  foodContact: 300,
} as const;

const L = contentLimits;

export const HomeContent = z.object({
  /** The hero statement; each line is set on its own line. */
  heroTitle: required(L.heroTitle).refine((v) => v.split("\n").length <= L.heroTitleLines, { message: "too many lines" }),
  /** The one-line offer under the statement. */
  heroOffer: required(L.heroOffer),
  /** "Who is behind it": the greeting, the short story teaser and the line under it. */
  meetTitle: required(L.meetTitle),
  meetText: required(L.meetText),
  meetClosing: plainText(L.meetClosing),
});

export const AboutMaterial = z.object({ id: itemId, name: required(L.materialName), text: plainText(L.materialText) });

export const AboutContent = z.object({
  /** "הסיפור שלי": one or more paragraphs. */
  story: required(L.story),
  materials: z.array(AboutMaterial).max(L.materials).refine(uniqueIds, { message: "duplicate id" }),
});

/** A question without an answer is kept for Tamara but never shown on the site. */
export const FaqItem = z.object({ id: itemId, question: required(L.question), answer: plainText(L.answer) });

export const FaqContent = z.object({
  items: z.array(FaqItem).max(L.faqItems).refine(uniqueIds, { message: "duplicate id" }),
});

export const CareRow = z.object({ id: itemId, material: required(L.careMaterial), yes: plainText(L.careCell), no: plainText(L.careCell) });

export const CareContent = z.object({
  rows: z.array(CareRow).max(L.careRows).refine(uniqueIds, { message: "duplicate id" }),
  foodContact: plainText(L.foodContact),
});

export const contentSchemas = { home: HomeContent, about: AboutContent, faq: FaqContent, care: CareContent } as const;

export type ContentPage = z.infer<typeof ContentPage>;
export type HomeContent = z.infer<typeof HomeContent>;
export type AboutContent = z.infer<typeof AboutContent>;
export type AboutMaterial = z.infer<typeof AboutMaterial>;
export type FaqContent = z.infer<typeof FaqContent>;
export type FaqItem = z.infer<typeof FaqItem>;
export type CareContent = z.infer<typeof CareContent>;
export type CareRow = z.infer<typeof CareRow>;
export type SiteContent = { home: HomeContent; about: AboutContent; faq: FaqContent; care: CareContent };
export type PageContent<P extends ContentPage> = SiteContent[P];
