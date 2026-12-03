/**
 * "My list" (docs/01 section 1.6): saved in the browser, no account. Pure functions over the stored list;
 * the browser store lives in ./store.ts.
 */
import { z } from "zod";
import type { InquiryItem } from "@/core/schemas";
import { site } from "@/core/site";

/** Matches InquiryBeacon's item cap, so the whole list always fits in one inquiry. */
export const MAX_ITEMS = 30;
/** Matches the cap on a choice value, since the note travels as one. */
export const NOTE_MAX = 200;
/** The note travels to Tamara as a choice with this label. */
export const NOTE_LABEL = "הערה";

export const WishlistItem = z.object({
  productId: z.string().min(1).max(128),
  productSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  productName: z.string().min(1).max(80),
  image: z.object({ path: z.string().min(1).max(300), alt: z.string().max(200) }).optional(),
  choices: z.record(z.string().max(40), z.string().max(200)).default({}),
  note: z.string().max(NOTE_MAX).default(""),
  addedAt: z.string().max(40),
});
export type WishlistItem = z.infer<typeof WishlistItem>;

/** What a page passes to the heart button. */
export type WishlistProduct = { id: string; slug?: string; name: string; image?: { path: string; alt: string } };

const Stored = z.object({ v: z.literal(1), items: z.array(z.unknown()) });

/** Tolerant: anything unreadable becomes an empty list, bad rows are dropped, good ones kept. */
export function parseStored(raw: string | null): WishlistItem[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const s = Stored.safeParse(data);
  if (!s.success) return [];
  const out: WishlistItem[] = [];
  const seen = new Set<string>();
  for (const row of s.data.items) {
    const r = WishlistItem.safeParse(row);
    if (r.success && !seen.has(r.data.productId)) {
      seen.add(r.data.productId);
      out.push(r.data);
    }
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

export function serialize(items: WishlistItem[]): string {
  return JSON.stringify({ v: 1, items });
}

export function hasItem(items: WishlistItem[], productId: string): boolean {
  return items.some((i) => i.productId === productId);
}

/** Adds a product, or updates its choices if it is already there (keeping the note). Full lists stay as they are. */
export function addItem(items: WishlistItem[], product: WishlistProduct, choices: Record<string, string> = {}, now: Date = new Date()): WishlistItem[] {
  const existing = items.find((i) => i.productId === product.id);
  if (existing) return items.map((i) => (i === existing ? { ...i, choices: { ...i.choices, ...choices } } : i));
  if (items.length >= MAX_ITEMS) return items;
  const candidate = WishlistItem.safeParse({
    productId: product.id,
    productSlug: product.slug,
    productName: product.name,
    image: product.image,
    choices,
    note: "",
    addedAt: now.toISOString(),
  });
  return candidate.success ? [...items, candidate.data] : items;
}

export function removeItem(items: WishlistItem[], productId: string): WishlistItem[] {
  return items.filter((i) => i.productId !== productId);
}

export function updateNote(items: WishlistItem[], productId: string, note: string): WishlistItem[] {
  return items.map((i) => (i.productId === productId ? { ...i, note: note.slice(0, NOTE_MAX) } : i));
}

/** The whole list as one inquiry's items. The note goes along as a choice so it shows in the message. */
export function toInquiryItems(items: WishlistItem[]): InquiryItem[] {
  return items.slice(0, MAX_ITEMS).map((i) => {
    const note = i.note.trim();
    return {
      productId: i.productId,
      productName: i.productName,
      ...(i.productSlug ? { productSlug: i.productSlug } : {}),
      choices: note ? { ...i.choices, [NOTE_LABEL]: note } : { ...i.choices },
      qty: 1,
    };
  });
}

export function productUrl(slug: string, base: string = site.url): string {
  return `${base.replace(/\/$/, "")}/p/${slug}`;
}

/**
 * The "send a hint" message, for someone who might buy a gift. Light wording, product links only. Private
 * notes stay out: they were written for Tamara, not for whoever gets the hint.
 */
export function hintMessage(items: WishlistItem[], base: string = site.url): string {
  if (items.length === 0) throw new Error("Nothing to hint at");
  const lines = ["רמז קטן, בלי לחץ 🙂", items.length === 1 ? "שמרתי משהו מהסטודיו של תמרה, למקרה שמחפשים לי מתנה:" : "שמרתי כמה דברים מהסטודיו של תמרה, למקרה שמחפשים לי מתנה:"];
  for (const i of items) {
    lines.push(`• ${i.productName}`);
    if (i.productSlug) lines.push(productUrl(i.productSlug, base));
  }
  return lines.join("\n");
}
