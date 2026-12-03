import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { Plate, type PlateLean } from "@/components/ui/Plate";
import { AvailabilityTag, SourceTag } from "@/components/ui/Tag";
import { formatPrice } from "@/core/format";
import type { Product } from "@/core/schemas";
import { wishlistProduct } from "./CatalogGrid";
import { PriceText } from "./Price";
import { WishlistHeart } from "./WishlistHeart";

/*
 * The catalogue as a composed page, not a grid of identical cards (docs/02 section
 * 2.7): a leading product as a larger plate with its type beside it, then rows of type with small plates between
 * hairlines. Rows alternate the plate's side, size and lean; from 60rem they run in two columns, the second
 * starting lower. Every item is one `li[data-testid=product-card]` whose name link is stretched over it; the heart
 * sits above the link.
 */

type Heading = "h2" | "h3";

/** The status labels: where it comes from and whether it is ready, outlined, each with its own shape. */
function Labels({ product }: { product: Product }) {
  return (
    <div className="flex flex-wrap gap-2">
      <SourceTag type={product.type} size="sm" />
      <AvailabilityTag availability={product.availability} size="sm" />
    </div>
  );
}

function Name({ product, as: H, className }: { product: Product; as: Heading; className: string }) {
  return (
    <H className={cx("min-w-0 font-display text-fg", className)}>
      <Link href={`/p/${product.slug}`} className="no-underline after:absolute after:inset-0 after:content-[''] hover:underline">
        {product.name}
      </Link>
    </H>
  );
}

function Heart({ product }: { product: Product }) {
  return (
    <div className="relative z-10 shrink-0">
      <WishlistHeart product={wishlistProduct(product)} appearance="plain" />
    </div>
  );
}

/** The leading product: a larger plate leaning towards the start, the type set low beside it. */
export function LeadEntry({ product, heading = "h2", preload, className }: { product: Product; heading?: Heading; preload?: boolean; className?: string }) {
  return (
    <li data-testid="product-card" className={cx("relative grid gap-x-[var(--gutter)] gap-y-6 stack:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] stack:items-end", className)}>
      <Plate
        image={product.images[0]}
        aspect="4 / 5"
        lean="start"
        preload={preload}
        sizes="(min-width: 60rem) 30rem, (min-width: 48rem) 40vw, 75vw"
        className="w-[min(78%,24rem)] stack:w-full stack:max-w-[30rem]"
      />
      <div className="flex min-w-0 flex-col gap-3 border-t-[1.5px] border-fg pt-4 stack:mb-10">
        <div className="flex items-start justify-between gap-4">
          <Name product={product} as={heading} className="text-title leading-[1.14] font-bold" />
          <Heart product={product} />
        </div>
        {product.description ? <p className="max-w-[34em] text-lead leading-[1.55] text-fg-2">{product.description}</p> : null}
        <p className="font-display text-subtitle font-semibold text-fg">
          <PriceText text={formatPrice(product.price)} />
        </p>
        <Labels product={product} />
      </div>
    </li>
  );
}

/**
 * A row of type with a small plate. `flip` puts the plate at the inline end, a little larger; `lean` tilts it.
 * Alternate both down a list so neighbouring rows differ.
 */
export function RowEntry({ product, heading = "h2", flip, lean = "none", preload, className }: { product: Product; heading?: Heading; flip?: boolean; lean?: PlateLean; preload?: boolean; className?: string }) {
  return (
    <li
      data-testid="product-card"
      className={cx(
        "relative grid items-start gap-x-5 border-b border-line py-6",
        flip ? "grid-cols-[minmax(0,1fr)_7rem] stack:grid-cols-[minmax(0,1fr)_9rem]" : "grid-cols-[6rem_minmax(0,1fr)] stack:grid-cols-[7.5rem_minmax(0,1fr)]",
        className,
      )}
    >
      <Plate image={product.images[0]} aspect="4 / 5" lean={lean} preload={preload} sizes="9rem" className={flip ? "order-last" : undefined} />
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <Name product={product} as={heading} className="pt-1 text-subtitle leading-[1.25] font-semibold" />
          <Heart product={product} />
        </div>
        <p className="text-body font-medium text-fg">
          <PriceText text={formatPrice(product.price)} />
        </p>
        <Labels product={product} />
      </div>
    </li>
  );
}

const leanOf = (i: number): PlateLean => ((i + Math.floor(i / 2)) % 2 ? "start" : "end");

/**
 * The catalogue and category list: a leading product, then rows of type. From 60rem the rows run in two columns
 * (the first half, then the second, so the reading order stays the catalogue's order), the second column starting
 * lower, so the two read as a ladder rather than a grid.
 */
export function CatalogList({ products, label, columns: twoColumns = true }: { products: Product[]; label: string; columns?: boolean }) {
  const [first, ...rest] = products;
  if (!first) return null;
  const half = Math.ceil(rest.length / 2);
  const columns = twoColumns && rest.length > 2 ? [rest.slice(0, half), rest.slice(half)] : [rest];
  return (
    <section aria-label={label}>
      <ul>
        <LeadEntry product={first} preload className="border-b border-line pb-10" />
      </ul>
      {rest.length ? (
        <div className={cx("grid gap-x-[var(--gutter)] main:items-start", columns.length > 1 && "main:grid-cols-2")}>
          {columns.map((col, c) => (
            <ul key={c} className={c === 1 ? "main:mt-[clamp(2.5rem,8svh,5rem)] main:border-t main:border-line" : undefined}>
              {col.map((p, j) => {
                const i = c * half + j;
                return <RowEntry key={p.id} product={p} flip={i % 2 === 1} lean={leanOf(i)} preload={i < 1} />;
              })}
            </ul>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Related items and examples: rows of type with small plates, no leading item. */
export function ProductRows({ products, label, labelledBy, heading = "h3", lean = true, columns = false, className }: { products: Product[]; label?: string; labelledBy?: string; heading?: Heading; lean?: boolean; columns?: boolean; className?: string }) {
  return (
    <ul aria-label={label} aria-labelledby={labelledBy} className={cx("grid gap-x-[var(--gutter)] border-t border-line", columns && "main:grid-cols-2", className)}>
      {products.map((p, i) => (
        <RowEntry key={p.id} product={p} heading={heading} flip={i % 2 === 1} lean={lean ? leanOf(i) : "none"} />
      ))}
    </ul>
  );
}
