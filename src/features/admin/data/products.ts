"use client";

import { Product, type ProductStatus } from "@/core/schemas";
import { canDeleteProduct } from "../logic/catalog";
import { diffFields } from "../logic/diff";
import { uniqueSlug } from "../logic/slug";
import { newId } from "../logic/token";
import { addEvent, batch, commit, nowIso, ref, refreshPublicSite, toDoc, type CommitResult } from "./base";

/** Creates or replaces a product. Throws a ZodError when the product is not valid. */
export async function saveProduct(input: Product, before: Product | null): Promise<CommitResult> {
  const now = nowIso();
  const product = Product.parse({ ...input, createdAt: before?.createdAt ?? input.createdAt ?? now, updatedAt: now });
  const b = batch();
  b.set(ref("products", product.id), toDoc(product));
  addEvent(
    b,
    before
      ? { entity: "product", entityId: product.id, action: "updated", changes: diffFields(before, product, ["description", "care"]) }
      : { entity: "product", entityId: product.id, action: "created", detail: { status: product.status } },
    now,
  );
  // A draft that never was public changes nothing on the site; anything else does (published, hidden, edited).
  const touchesSite = product.status === "published" || before?.status === "published";
  return commit(b, undefined, touchesSite ? () => refreshPublicSite([product.slug, ...(before ? [before.slug] : [])]) : undefined);
}

export async function setProductStatus(product: Product, status: ProductStatus): Promise<CommitResult> {
  return saveProduct({ ...product, status }, product);
}

/** A copy as a draft, with " (עותק)" in the name and a free slug. Photos are shared until replaced. */
export async function duplicateProduct(product: Product, takenSlugs: ReadonlySet<string>): Promise<{ id: string; result: CommitResult }> {
  const id = newId();
  const now = nowIso();
  const copy: Product = {
    ...product,
    id,
    status: "draft",
    name: `${product.name} (עותק)`.slice(0, 80),
    slug: uniqueSlug(`${product.slug}-copy`.slice(0, 70), takenSlugs),
    featured: false,
    sample: false,
    createdAt: now,
    updatedAt: now,
  };
  const result = await saveProduct(copy, null);
  return { id, result };
}

export class PublishedProductError extends Error {
  constructor() {
    super("a published product is hidden before it is deleted");
  }
}

/**
 * Deletes a draft or hidden product, with a change-log entry in the same batch. A published product is hidden
 * first (`canDeleteProduct`); this refuses one. Inquiries and orders keep working: their items carry the
 * product's name (and slug) as it was. The photos stay in storage: there is no server route that deletes media
 * variants, a duplicated product shares its photos until they are replaced, and the private originals are
 * removed by the uploads bucket's 30-day lifecycle rule.
 */
export async function deleteProduct(product: Product): Promise<CommitResult> {
  if (!canDeleteProduct(product)) throw new PublishedProductError();
  const now = nowIso();
  const b = batch();
  b.delete(ref("products", product.id));
  addEvent(b, { entity: "product", entityId: product.id, action: "deleted", detail: { status: product.status, slug: product.slug } }, now);
  // Not public now, but its page may still be cached from before it was hidden.
  return commit(b, undefined, () => refreshPublicSite([product.slug]));
}

export function newProductId(): string {
  return newId();
}
