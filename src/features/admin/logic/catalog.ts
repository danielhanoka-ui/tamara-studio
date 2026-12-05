/**
 * Catalog housekeeping: categories (validation, ids, order, product counts, removing a category from the
 * products that carry it) and the rule for deleting a product. Pure; unit-tested in catalog.test.ts.
 */
import type { Category, Product } from "@/core/schemas";
import { isValidSlug, uniqueSlug } from "./slug";

/**
 * Categories the home page shows as bands by their id, with links to `/c/<id>` written into the page
 * (src/app/(site)/page.tsx, src/components/site/home/sections.tsx). Their address stays fixed, so those links
 * keep working; renaming them and editing the description is fine.
 */
export const HOME_BAND_CATEGORY_IDS: readonly string[] = ["home-decor", "judaica"];

export const isHomeBandCategory = (id: string) => HOME_BAND_CATEGORY_IDS.includes(id);

/** What the home band categories are called when created from the "קטגוריות" screen in one tap. */
export const HOME_BAND_CATEGORY_DEFAULTS: readonly Pick<Category, "id" | "slug" | "name" | "blurb">[] = [
  { id: "home-decor", slug: "home-decor", name: "עיצוב לבית", blurb: "מגשים, תחתיות ופריטים שמשמחים את הבית." },
  { id: "judaica", slug: "judaica", name: "יודאיקה", blurb: "פמוטים, ברכות ופריטים לשבת ולחג." },
];

/**
 * The home band categories that do not exist yet, ready to save after the existing ones. The home page and the
 * site menu link to `/c/home-decor` and `/c/judaica`, so without them those links answer 404. A slug already
 * taken by another category is left out (the owner sorts that out by hand).
 */
export function missingHomeBandCategories(categories: readonly Category[]): Category[] {
  let sort = nextCategorySort(categories);
  const out: Category[] = [];
  for (const d of HOME_BAND_CATEGORY_DEFAULTS) {
    if (categories.some((c) => c.id === d.id || c.slug === d.slug)) continue;
    out.push({ ...d, sort });
    sort += 1;
  }
  return out;
}

export type CategoryInput = Pick<Category, "name" | "slug" | "blurb">;
export type CategoryErrors = Partial<Record<"name" | "slug" | "blurb", string>>;

/** What stops a category from being saved. `others` are the other categories (not the one being edited). */
export function categoryErrors(input: CategoryInput, others: readonly Pick<Category, "slug">[]): CategoryErrors {
  const e: CategoryErrors = {};
  const name = input.name.trim();
  if (!name) e.name = "צריך שם לקטגוריה";
  else if (name.length > 40) e.name = "עד 40 תווים";
  if (!input.slug) e.slug = "צריך כתובת";
  else if (!isValidSlug(input.slug)) e.slug = "רק אותיות לטיניות קטנות, ספרות ומקפים";
  else if (others.some((c) => c.slug === input.slug)) e.slug = "הכתובת הזו כבר בשימוש בקטגוריה אחרת";
  if (input.blurb.length > 200) e.blurb = "עד 200 תווים";
  return e;
}

/** The document id of a new category: its slug, or `slug-2`, `slug-3`… when that id was ever taken. */
export function newCategoryId(slug: string, existingIds: Iterable<string>): string {
  return uniqueSlug(slug, new Set(existingIds));
}

/** The `sort` for a category added at the end. */
export function nextCategorySort(categories: readonly Pick<Category, "sort">[]): number {
  return categories.reduce((m, c) => Math.max(m, c.sort), 0) + 1;
}

/** The list with the item at `from` moved to `to`; the same list when either index is out of range. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/** Positions 1, 2, 3… for the given order; only the categories whose `sort` changes. */
export function resortedCategories<T extends Pick<Category, "id" | "sort">>(ordered: readonly T[]): T[] {
  return ordered.flatMap((c, i) => (c.sort === i + 1 ? [] : [{ ...c, sort: i + 1 }]));
}

export type CategoryCount = { total: number; published: number };

/** Per category id: how many products carry it, and how many of those are on the site. */
export function productCounts(products: readonly Pick<Product, "categoryIds" | "status">[]): Map<string, CategoryCount> {
  const counts = new Map<string, CategoryCount>();
  for (const p of products) {
    for (const id of new Set(p.categoryIds)) {
      const c = counts.get(id) ?? { total: 0, published: 0 };
      c.total++;
      if (p.status === "published") c.published++;
      counts.set(id, c);
    }
  }
  return counts;
}

/** "אין מוצרים", "מוצר אחד", "3 מוצרים". */
export function productsPhrase(n: number): string {
  return n === 0 ? "אין מוצרים" : n === 1 ? "מוצר אחד" : `${n} מוצרים`;
}

/**
 * The products that carry `categoryId`, each with that id removed from `categoryIds`. Deleting a category
 * writes these in the same batch, so no product is left pointing at a category that no longer exists.
 */
export function withoutCategory<T extends Pick<Product, "id" | "categoryIds">>(products: readonly T[], categoryId: string): T[] {
  return products.flatMap((p) => (p.categoryIds.includes(categoryId) ? [{ ...p, categoryIds: p.categoryIds.filter((c) => c !== categoryId) }] : []));
}

/**
 * Only a product that is not on the site can be deleted: a published one is hidden first, so a delete is
 * never the way something disappears from the shop by accident.
 */
export function canDeleteProduct(product: Pick<Product, "status">): boolean {
  return product.status !== "published";
}
