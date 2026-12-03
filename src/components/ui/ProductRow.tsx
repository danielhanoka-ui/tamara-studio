import Link from "next/link";
import { formatPrice } from "@/core/format";
import { cx } from "./cx";
import { HeartToggle } from "./HeartToggle";
import { Plate, type PlateLean } from "./Plate";
import type { ProductCardProduct } from "./ProductCard";
import { AvailabilityTag, SourceTag } from "./Tag";

export type ProductRowProps = {
  product: ProductCardProduct;
  /** Defaults to `/p/{slug}`. */
  href?: string;
  /** Heading level for the product name inside its list. */
  headingLevel?: 2 | 3 | 4;
  /** Which status labels to show. Default: source and availability. */
  tags?: Array<"source" | "availability">;
  /** Optional one-line description under the name. */
  line?: string;
  /** Tilt of the small plate. Alternate down a list for a hand-set feel; default none. */
  lean?: PlateLean;
  preload?: boolean;
  /** Heart button at the row's inline end. Off by default. */
  showHeart?: boolean;
  saved?: boolean;
  defaultSaved?: boolean;
  onSavedChange?: (saved: boolean) => void;
  className?: string;
};

/**
 * A product as a row of type: a small plate at the inline start, the name in the serif, the price, the status
 * labels as type, and a hairline below. Use inside a `<ul>`; for catalogue lists, not grids of identical cards.
 */
export function ProductRow({ product, href, headingLevel = 3, tags = ["source", "availability"], line, lean = "none", preload, showHeart, saved, defaultSaved, onSavedChange, className }: ProductRowProps) {
  const image = product.images[0];
  const link = href ?? `/p/${product.slug}`;
  const Heading = `h${headingLevel}` as const;
  return (
    <article className={cx("relative grid grid-cols-[5.5rem_1fr_auto] items-start gap-x-5 border-b border-line py-5 sm:grid-cols-[7rem_1fr_auto]", className)}>
      <Plate image={image} aspect="4 / 5" sizes="7rem" preload={preload} lean={lean} sample={false} />
      <div className="flex min-w-0 flex-col gap-1">
        <Heading className="font-display text-lead leading-snug font-semibold text-fg">
          <Link href={link} className="no-underline after:absolute after:inset-0 after:content-[''] hover:underline">
            {product.name}
          </Link>
        </Heading>
        {line ? <p className="text-small text-fg-2">{line}</p> : null}
        <p className="text-body font-medium text-fg">
          <bdi className="figures">{formatPrice(product.price)}</bdi>
        </p>
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {tags.map((t) =>
              t === "source" ? <SourceTag key={t} type={product.type} variant="type" /> : <AvailabilityTag key={t} availability={product.availability} variant="type" />,
            )}
          </div>
        ) : null}
        {image?.path.startsWith("/graphics/sample/") ? <p className="text-micro text-fg-2">תמונה לדוגמה</p> : null}
      </div>
      {showHeart ? (
        <div className="relative z-10">
          <HeartToggle appearance="plain" label={`לשמור ברשימה: ${product.name}`} pressed={saved} defaultPressed={defaultSaved} onPressedChange={onSavedChange} />
        </div>
      ) : (
        <span />
      )}
    </article>
  );
}
