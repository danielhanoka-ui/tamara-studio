import { ProductCard } from "@/components/ui/ProductCard";
import { cx } from "@/components/ui/cx";
import type { Product } from "@/core/schemas";
import { WishlistHeart } from "./WishlistHeart";

export function wishlistProduct(p: Product) {
  const img = p.images[0];
  return { id: p.id, slug: p.slug, name: p.name, image: img ? { path: img.path, alt: img.alt } : undefined };
}

/**
 * One product as a plate with type beneath, for a short selection (the home page's featured items): the
 * server-rendered ProductCard, with the list heart as a small client island on the plate's corner (the card's own
 * heart is uncontrolled, so it is hidden and replaced by one wired to "my list"). The catalogue, category, related
 * items and event examples use the composed rows in `CatalogList.tsx` instead.
 */
export function CatalogCard({ product, preload, sizes, className, headingLevel = 3 }: { product: Product; preload?: boolean; sizes?: string; className?: string; headingLevel?: 2 | 3 }) {
  return (
    <li className={cx("relative", className)} data-testid="product-card">
      <ProductCard product={product} showHeart={false} preload={preload} sizes={sizes} headingLevel={headingLevel} />
      <div className="absolute top-2 end-2 z-10">
        <WishlistHeart product={wishlistProduct(product)} />
      </div>
    </li>
  );
}
