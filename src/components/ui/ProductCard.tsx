import Link from "next/link";
import type { Product } from "@/core/schemas";
import { formatPrice } from "@/core/format";
import { cx } from "./cx";
import { HeartToggle } from "./HeartToggle";
import { Plate, type PlateLean } from "./Plate";
import { AvailabilityTag, SourceTag } from "./Tag";

export type ProductCardProduct = Pick<Product, "name" | "slug" | "price" | "type" | "availability" | "images">;

export type ProductCardProps = {
  product: ProductCardProduct;
  /** Defaults to `/p/{slug}`. */
  href?: string;
  /**
   * A ready image URL that overrides the product's first photo (the admin preview passes a local object URL).
   * Without it the first photo renders through `ProductPhoto`, which knows placeholders and processed variants.
   */
  imageSrc?: string;
  /** `sizes` for the image. Default fits the two-column mobile grid and 3–4 columns on desktop. */
  sizes?: string;
  /** Preload the image (first card above the fold). */
  preload?: boolean;
  /** Heart state. Omit `saved` for an uncontrolled heart; pass `showHeart={false}` to hide it. */
  saved?: boolean;
  defaultSaved?: boolean;
  onSavedChange?: (saved: boolean) => void;
  showHeart?: boolean;
  /** Which status labels to show, at most two. Default: source and availability. */
  tags?: Array<"source" | "availability">;
  /** Heading level for the product name inside its list. */
  headingLevel?: 2 | 3 | 4;
  /** Tilt of the plate. Neighbours should lean opposite ways. Default none. */
  lean?: PlateLean;
  className?: string;
};

/**
 * A product as a plate with type beneath: the plate (4:5), the name in the serif, the price, and the status labels
 * set as type under a hairline. The name's link is stretched over the whole item; the heart is a separate button
 * on the plate's top inline-end corner.
 */
export function ProductCard({
  product,
  href,
  imageSrc,
  sizes = "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw",
  preload,
  saved,
  defaultSaved,
  onSavedChange,
  showHeart = true,
  tags = ["source", "availability"],
  headingLevel = 3,
  lean = "none",
  className,
}: ProductCardProps) {
  const image = product.images[0];
  const link = href ?? `/p/${product.slug}`;
  const Heading = `h${headingLevel}` as const;
  const shown = tags.slice(0, 2);

  return (
    <article className={cx("relative flex flex-col", className)}>
      <div className="relative">
        <Plate image={image} src={imageSrc} alt={image?.alt} aspect="4 / 5" sizes={sizes} preload={preload} lean={lean} />
        {showHeart ? (
          <div className="absolute top-2 end-2 z-10">
            <HeartToggle label={`לשמור ברשימה: ${product.name}`} pressed={saved} defaultPressed={defaultSaved} onPressedChange={onSavedChange} />
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 pt-3">
        <Heading className="font-display text-lead leading-snug font-semibold text-fg">
          <Link href={link} className="no-underline after:absolute after:inset-0 after:content-[''] hover:underline">
            {product.name}
          </Link>
        </Heading>
        <p className="text-body font-medium text-fg">
          <bdi className="figures">{formatPrice(product.price)}</bdi>
        </p>
        {shown.length > 0 ? (
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2">
            {shown.map((t) =>
              t === "source" ? (
                <SourceTag key={t} type={product.type} variant="type" />
              ) : (
                <AvailabilityTag key={t} availability={product.availability} variant="type" />
              ),
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}
