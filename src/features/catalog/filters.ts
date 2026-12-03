/**
 * Catalog filters (docs/01 section 1.6, "קטלוג וקטגוריה"): one row of chips, driven by URL search
 * params so they work without JavaScript and the page stays server-rendered. Pure functions.
 *
 * Products carry no "type of item" field, so the dimensions are category, material, colour and
 * "ready to ship". Each dimension holds at most one value; choosing another value replaces it.
 */
import type { Category, Material, Product } from "@/core/schemas";

export type MaterialKey = "epoxy" | "plaster";

export const materialLabels: Record<MaterialKey, string> = { epoxy: "אפוקסי", plaster: "גבס" };

export type CatalogFilters = { cat?: string; material?: MaterialKey; color?: string; ready?: boolean };

export type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.length <= 64 ? s : undefined;
}

/** Unknown values are dropped rather than producing an empty page for a mistyped link. */
export function parseFilters(params: SearchParams, known: { categories: Category[]; colors: Material[] }): CatalogFilters {
  const out: CatalogFilters = {};
  const cat = first(params.cat);
  if (cat && known.categories.some((c) => c.slug === cat)) out.cat = cat;
  const material = first(params.material);
  if (material === "epoxy" || material === "plaster") out.material = material;
  const color = first(params.color);
  if (color && known.colors.some((m) => m.id === color)) out.color = color;
  if (first(params.ready) === "1") out.ready = true;
  return out;
}

/** Coarse material from the free-text field ("גבס ואפוקסי" counts as both). */
export function materialKeys(p: Pick<Product, "material">): MaterialKey[] {
  const text = p.material ?? "";
  const keys: MaterialKey[] = [];
  if (text.includes("אפוקסי")) keys.push("epoxy");
  if (text.includes("גבס")) keys.push("plaster");
  return keys;
}

/** In stock, or a one-of-a-kind piece that is still there. */
export function isReadyToShip(p: Pick<Product, "availability">): boolean {
  const a = p.availability;
  if (a.mode === "in_stock") return a.qty > 0;
  if (a.mode === "one_of_a_kind") return !a.sold;
  return false;
}

export function applyFilters(products: Product[], f: CatalogFilters, categories: Category[]): Product[] {
  const catId = f.cat ? categories.find((c) => c.slug === f.cat)?.id : undefined;
  return products.filter(
    (p) =>
      (!catId || p.categoryIds.includes(catId)) &&
      (!f.material || materialKeys(p).includes(f.material)) &&
      (!f.color || p.materialIds.includes(f.color)) &&
      (!f.ready || isReadyToShip(p)),
  );
}

export function isFiltered(f: CatalogFilters): boolean {
  return Boolean(f.cat || f.material || f.color || f.ready);
}

/** The URL with one dimension toggled: the same value again clears it, another value replaces it. */
export function filterHref(basePath: string, f: CatalogFilters, change: Partial<CatalogFilters>): string {
  const next: CatalogFilters = { ...f };
  for (const [k, v] of Object.entries(change) as Array<[keyof CatalogFilters, CatalogFilters[keyof CatalogFilters]]>) {
    if (next[k] === v) delete next[k];
    else (next as Record<string, unknown>)[k] = v;
  }
  const qs = new URLSearchParams();
  if (next.cat) qs.set("cat", next.cat);
  if (next.material) qs.set("material", next.material);
  if (next.color) qs.set("color", next.color);
  if (next.ready) qs.set("ready", "1");
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export type FilterChip = { key: string; label: string; href: string; selected: boolean; swatch?: string };

/**
 * The one chip row. `showCategories` is off on a category page. Materials and colours appear only when
 * at least one product in scope has them, so no chip leads to an empty page on its own.
 */
export function filterChips(args: {
  basePath: string;
  filters: CatalogFilters;
  scope: Product[];
  categories: Category[];
  colors: Material[];
  showCategories: boolean;
}): FilterChip[] {
  const { basePath, filters, scope, categories, colors, showCategories } = args;
  const chips: FilterChip[] = [{ key: "all", label: "הכל", href: basePath, selected: !isFiltered(filters) }];
  if (showCategories) {
    for (const c of categories) {
      if (!scope.some((p) => p.categoryIds.includes(c.id))) continue;
      chips.push({ key: `cat-${c.slug}`, label: c.name, href: filterHref(basePath, filters, { cat: c.slug }), selected: filters.cat === c.slug });
    }
  }
  for (const m of ["epoxy", "plaster"] as const) {
    if (!scope.some((p) => materialKeys(p).includes(m))) continue;
    chips.push({ key: `material-${m}`, label: materialLabels[m], href: filterHref(basePath, filters, { material: m }), selected: filters.material === m });
  }
  for (const c of colors) {
    if (!scope.some((p) => p.materialIds.includes(c.id))) continue;
    chips.push({ key: `color-${c.id}`, label: c.name, href: filterHref(basePath, filters, { color: c.id }), selected: filters.color === c.id, swatch: c.color });
  }
  if (scope.some(isReadyToShip)) {
    chips.push({ key: "ready", label: "מוכן למסירה", href: filterHref(basePath, filters, { ready: true }), selected: Boolean(filters.ready) });
  }
  return chips;
}
