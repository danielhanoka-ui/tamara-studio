"use client";

import { arrayRemove } from "firebase/firestore";
import { Category, type Product } from "@/core/schemas";
import { diffFields } from "../logic/diff";
import { resortedCategories, withoutCategory } from "../logic/catalog";
import { addEvent, batch, commit, nowIso, ref, refreshPublicSite, toDoc, type CommitResult } from "./base";

/**
 * Categories (the "קטגוריות" screen). Every change shows on the public site (the shop's chips, the category
 * pages, the home page bands, the sitemap), so each one asks the server to drop its cached copy once the write
 * has reached it. A category page whose slug changed or that was deleted answers 404 from then on.
 */

/** Creates or replaces a category. Throws a ZodError when it is not valid. */
export async function saveCategory(input: Category, before: Category | null): Promise<CommitResult> {
  const c = Category.parse(input);
  const b = batch();
  b.set(ref("categories", c.id), toDoc(c));
  addEvent(b, before ? { entity: "category", entityId: c.id, action: "updated", changes: diffFields(before, c, ["blurb"]) } : { entity: "category", entityId: c.id, action: "created" });
  return commit(b, undefined, () => refreshPublicSite());
}

/** Creates several new categories in one batch (the home band categories, from one tap). */
export async function createCategories(input: readonly Category[]): Promise<CommitResult> {
  if (input.length === 0) return "saved";
  const b = batch();
  for (const raw of input) {
    const c = Category.parse(raw);
    b.set(ref("categories", c.id), toDoc(c));
    addEvent(b, { entity: "category", entityId: c.id, action: "created" });
  }
  return commit(b, undefined, () => refreshPublicSite());
}

/** Writes a new `sort` for every category whose position changed. */
export async function reorderCategories(ordered: Category[]): Promise<CommitResult> {
  const changed = resortedCategories(ordered);
  if (changed.length === 0) return "saved";
  const b = batch();
  for (const c of changed) b.set(ref("categories", c.id), toDoc(Category.parse(c)));
  addEvent(b, { entity: "category", entityId: "list", action: "reordered" });
  return commit(b, undefined, () => refreshPublicSite());
}

/**
 * Deletes a category and, in the same batch, takes its id out of every product that carries it (with a
 * change-log entry per product), so no product points at a category that is gone. `arrayRemove` leaves any
 * other category edits made meanwhile on another phone intact.
 */
export async function deleteCategory(category: Category, products: readonly Product[]): Promise<CommitResult> {
  const now = nowIso();
  const affected = withoutCategory(products, category.id);
  const b = batch();
  b.delete(ref("categories", category.id));
  for (const after of affected) {
    const before = products.find((p) => p.id === after.id)!;
    b.update(ref("products", after.id), { categoryIds: arrayRemove(category.id), updatedAt: now });
    addEvent(b, { entity: "product", entityId: after.id, action: "category_removed", changes: diffFields({ categoryIds: before.categoryIds }, { categoryIds: after.categoryIds }) }, now);
  }
  addEvent(b, { entity: "category", entityId: category.id, action: "deleted", detail: { slug: category.slug, products: String(affected.length) } }, now);
  // Product pages pick their related items by category and are cached per slug.
  const slugs = affected.filter((p) => p.status === "published").map((p) => p.slug);
  return commit(b, undefined, () => refreshPublicSite(slugs));
}
