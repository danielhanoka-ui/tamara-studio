import { Band } from "@/components/ui/Band";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Category } from "@/core/schemas";
import { Illustration } from "@/content/Illustration";
import { PageHead } from "@/content/PageHead";
import { CatalogList } from "./CatalogList";
import { getAvailableColors, getCatalogCategories, getCatalogProducts } from "./data";
import { applyFilters, filterChips, isFiltered, parseFilters, type FilterChip, type SearchParams } from "./filters";

/** The one row of filter chips. Plain links, so they work without JavaScript; it scrolls sideways on phones. */
function Filters({ chips }: { chips: FilterChip[] }) {
  return (
    <nav aria-label="סינון" className="mt-[clamp(2rem,4vw,3.5rem)]">
      <ul className="ui-scroll-row -mx-[var(--gutter)] flex snap-x scroll-px-[var(--gutter)] gap-2 overflow-x-auto px-[var(--gutter)] pb-2 main:mx-0 main:flex-wrap main:px-0">
        {chips.map((c) => (
          <li key={c.key} className="shrink-0">
            <Chip href={c.href} selected={c.selected}>
              {/* The colour of a material on the board: data, not a design token. Round, like the colour drops. */}
              {c.swatch ? <span aria-hidden="true" className="me-0.5 inline-block size-3.5 shrink-0 rounded-full border border-line-strong" style={{ backgroundColor: c.swatch }} /> : null}
              {c.label}
            </Chip>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The catalogue and category pages (docs/01 section 1.6): the page head with one row of filter chips that are
 * plain links, then the composed list, or the empty state with the spec's wording. The catalogue's head is on
 * paper with one illustration (the tray); a category's head is on the burgundy band, which owns what is offered,
 * and only Judaica carries a picture (the candlesticks illustration, on the paper beside its list).
 */
export async function CatalogPage({ category, basePath, searchParams }: { category?: Category; basePath: string; searchParams: SearchParams }) {
  const [all, categories, colors] = await Promise.all([getCatalogProducts(), getCatalogCategories(), getAvailableColors()]);
  const scope = category ? all.filter((p) => p.categoryIds.includes(category.id)) : all;
  const filters = parseFilters(searchParams, { categories, colors });
  if (category) delete filters.cat;
  const shown = applyFilters(scope, filters, categories);
  const chips = filterChips({ basePath, filters, scope, categories, colors, showCategories: !category });
  const title = category?.name ?? "כל העבודות";
  const blurb = category?.blurb || "עיצוב לבית, יודאיקה ומתנות. כל פריט נוצק ביד, ואפשר להתאים גוון והקדשה.";

  // One picture per screen: the empty state brings its own drop ornament, so the page gives up its illustration
  // then. The catalogue's illustration stands in its paper head; a full illustration may not stand on the burgundy
  // band, so Judaica's stands on the paper beside its list instead.
  const picture = shown.length && !category ? <Illustration name="tray" preload sizes="(min-width: 60rem) 30rem, 80vw" className="w-[min(80%,30rem)]" /> : null;
  const aside = shown.length && category?.slug === "judaica" ? <Illustration name="candlesticks" sizes="(min-width: 60rem) 28rem, 80vw" className="w-[min(80%,28rem)]" /> : null;

  return (
    <>
      <PageHead ground={category ? "burgundy" : "paper"} title={title} lead={blurb} picture={picture}>
        {chips.length > 1 ? <Filters chips={chips} /> : null}
      </PageHead>

      <Band ground="paper" padded={false} className="pt-[clamp(2.5rem,5vw,5rem)] pb-[var(--section)]">
        <div className="mx-auto max-w-[var(--container)]">
          <p className="sr-only" role="status">
            {shown.length} פריטים
          </p>
          {shown.length ? (
            <div className={aside ? "grid gap-x-[var(--gutter)] gap-y-12 main:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] main:items-start" : undefined}>
              <CatalogList products={shown} label={isFiltered(filters) ? `${title}, מסונן` : title} columns={!aside} />
              {aside ? <div className="flex justify-end main:pt-4">{aside}</div> : null}
            </div>
          ) : (
            <EmptyState
              message="עוד לא יצקתי משהו כזה. רוצה שננסה?"
              action={
                <Button href="/custom" variant="secondary">
                  להזמנה אישית
                </Button>
              }
            />
          )}
        </div>
      </Band>
    </>
  );
}
