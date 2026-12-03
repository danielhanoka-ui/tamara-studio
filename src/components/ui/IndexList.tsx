import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Numeral } from "./Typography";

export type IndexItem = {
  title: ReactNode;
  /** One line of secondary text. */
  line?: ReactNode;
  href?: string;
  /** Optional small outlined label for a special row (a `Tag`). */
  tag?: ReactNode;
};

export type IndexListProps = {
  items: IndexItem[];
  /** Heading level of each row's title. */
  headingLevel?: 3 | 4;
  /** Split into two columns from 60rem, the second starting lower. Default true when there are four or more items. */
  columns?: boolean;
  className?: string;
};

function Row({ item, n, headingLevel }: { item: IndexItem; n: number; headingLevel: 3 | 4 }) {
  const Heading = `h${headingLevel}` as const;
  const title = item.href ? (
    <Link href={item.href} className="no-underline after:absolute after:inset-0 after:content-[''] hover:underline">
      {item.title}
    </Link>
  ) : (
    item.title
  );
  return (
    <li className="relative grid grid-cols-[1.3em_1fr] items-baseline gap-x-4 border-b border-line py-4 text-numeral-index">
      <Numeral value={n} size="index" />
      <div className="min-w-0 font-body text-body">
        <Heading className="font-display text-subtitle leading-snug font-semibold text-fg">
          <span className="sr-only">{n}. </span>
          {title}
        </Heading>
        {item.line ? <p className="mt-1 text-body text-fg-2">{item.line}</p> : null}
        {item.tag ? <div className="mt-2">{item.tag}</div> : null}
      </div>
    </li>
  );
}

/**
 * A contents list for a burgundy band, set like the contents page of a book: a large numeral in the action ink in a
 * column 1.3 times its own size (never wrapping), a serif title, one secondary line, a hairline. Two ordered
 * columns from 60rem, the second starting lower with the right `start`. Numerals only where the list is real.
 */
export function IndexList({ items, headingLevel = 3, columns, className }: IndexListProps) {
  const split = columns ?? items.length >= 4;
  if (!split) {
    return (
      <ol className={cx("border-t border-line", className)}>
        {items.map((item, i) => (
          <Row key={i} item={item} n={i + 1} headingLevel={headingLevel} />
        ))}
      </ol>
    );
  }
  const half = Math.ceil(items.length / 2);
  return (
    <div className={cx("grid gap-x-[var(--gutter)] min-[60rem]:grid-cols-2", className)}>
      <ol className="border-t border-line">
        {items.slice(0, half).map((item, i) => (
          <Row key={i} item={item} n={i + 1} headingLevel={headingLevel} />
        ))}
      </ol>
      <ol start={half + 1} className="border-t border-line min-[60rem]:mt-[clamp(2rem,8svh,5rem)] max-[60rem]:border-t-0">
        {items.slice(half).map((item, i) => (
          <Row key={i} item={item} n={half + i + 1} headingLevel={headingLevel} />
        ))}
      </ol>
    </div>
  );
}
