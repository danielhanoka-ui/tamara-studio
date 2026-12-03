"use client";

import { Product, type ProductStatus } from "@/core/schemas";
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

export function newProductId(): string {
  return newId();
}
