/**
 * The product form's state, kept flat and forgiving (numbers may be missing while typing), and the
 * conversion to a schema-valid Product. Pure; unit-tested.
 */
import { Product, type Customization, type ProductImage, type ProductStatus, type ProductType } from "@/core/schemas";
import { isValidSlug, slugify } from "./slug";

export type ProductDraft = {
  id: string;
  type: ProductType | null;
  status: ProductStatus;
  name: string;
  description: string;
  slug: string;
  /** False while the slug still follows the name automatically. */
  slugEdited: boolean;
  priceMode: "fixed" | "from" | "quote";
  priceAmount?: number;
  availMode: "in_stock" | "made_to_order" | "one_of_a_kind";
  qty?: number;
  leadDays?: number;
  sold: boolean;
  includes: string;
  material: string;
  dimensions: string;
  care: string;
  materialIds: string[];
  categoryIds: string[];
  customizations: Customization[];
  images: ProductImage[];
  featured: boolean;
  printfulId: string;
  sort: number;
  sample: boolean;
  createdAt?: string;
};

export function emptyDraft(id: string, sort: number): ProductDraft {
  return {
    id,
    type: null,
    status: "draft",
    name: "",
    description: "",
    slug: "",
    slugEdited: false,
    priceMode: "fixed",
    availMode: "made_to_order",
    leadDays: 7,
    sold: false,
    includes: "",
    material: "",
    dimensions: "",
    care: "",
    materialIds: [],
    categoryIds: [],
    customizations: [],
    images: [],
    featured: false,
    printfulId: "",
    sort,
    sample: false,
  };
}

export function draftFromProduct(p: Product): ProductDraft {
  return {
    id: p.id,
    type: p.type,
    status: p.status,
    name: p.name,
    description: p.description,
    slug: p.slug,
    slugEdited: true,
    priceMode: p.price.mode,
    priceAmount: p.price.mode === "quote" ? undefined : p.price.amount,
    availMode: p.availability.mode,
    qty: p.availability.mode === "in_stock" ? p.availability.qty : undefined,
    leadDays: p.availability.mode === "made_to_order" ? p.availability.leadDays : 7,
    sold: p.availability.mode === "one_of_a_kind" ? p.availability.sold : false,
    includes: p.includes ?? "",
    material: p.material ?? "",
    dimensions: p.dimensions ?? "",
    care: p.care ?? "",
    materialIds: p.materialIds,
    categoryIds: p.categoryIds,
    customizations: p.customizations,
    images: p.images,
    featured: p.featured,
    printfulId: p.printful?.syncProductId ?? "",
    sort: p.sort,
    sample: p.sample,
    createdAt: p.createdAt,
  };
}

/** The slug shown in the form: typed by Tamara, or derived from the name. */
export function effectiveSlug(d: Pick<ProductDraft, "slug" | "slugEdited" | "name">): string {
  return d.slugEdited ? d.slug : slugify(d.name);
}

export type DraftErrors = Partial<Record<"type" | "name" | "slug" | "price" | "availability" | "images" | "photos" | "customizations", string>>;

/** Problems to fix before saving. Publishing also needs at least one photo, and every photo processed. */
export function draftErrors(d: ProductDraft, takenSlugs: ReadonlySet<string>, forPublish: boolean): DraftErrors {
  const e: DraftErrors = {};
  if (!d.type) e.type = "צריך לבחור סוג מוצר";
  if (!d.name.trim()) e.name = "צריך שם למוצר";
  const slug = effectiveSlug(d);
  if (!isValidSlug(slug)) e.slug = "רק אותיות לטיניות קטנות, ספרות ומקפים";
  else if (takenSlugs.has(slug)) e.slug = "הכתובת הזו כבר בשימוש במוצר אחר";
  if (d.priceMode !== "quote" && !(d.priceAmount && d.priceAmount > 0)) e.price = "צריך מחיר";
  if (d.availMode === "in_stock" && (d.qty === undefined || !Number.isInteger(d.qty) || d.qty < 0)) e.availability = "כמה יש במלאי?";
  if (d.availMode === "made_to_order" && !(d.leadDays && Number.isInteger(d.leadDays) && d.leadDays > 0)) e.availability = "כמה ימי עבודה להכנה?";
  if (d.images.some((i) => !i.alt.trim())) e.images = "לכל תמונה צריך תיאור קצר, בשביל מי שלא רואה אותה";
  if (forPublish && d.images.length === 0) e.photos = "כדי לפרסם צריך לפחות תמונה אחת";
  // A path still under uploads/ was not processed (src/features/media/README.md); the site would not show it.
  else if (forPublish && d.images.some((i) => i.path.startsWith("uploads/"))) e.photos = "יש תמונה שעוד לא הוכנה לאתר. אפשר לנסות שוב בשלב התמונות";
  if (d.customizations.some((c) => !c.label.trim())) e.customizations = "לכל התאמה צריך שם";
  if (d.customizations.some((c) => c.type === "choice" && !(c.options && c.options.length))) e.customizations = "להתאמה מסוג בחירה צריך אפשרויות";
  return e;
}

const opt = (s: string) => (s.trim() ? s.trim() : undefined);

export function productFromDraft(d: ProductDraft, status: ProductStatus, now: string): Product {
  return Product.parse({
    id: d.id,
    type: d.type,
    status,
    slug: effectiveSlug(d),
    name: d.name.trim(),
    description: d.description.trim(),
    categoryIds: d.categoryIds,
    images: d.images.map((i) => ({ ...i, alt: i.alt.trim() })),
    price: d.priceMode === "quote" ? { mode: "quote" } : { mode: d.priceMode, amount: d.priceAmount },
    includes: opt(d.includes),
    material: opt(d.material),
    dimensions: opt(d.dimensions),
    care: opt(d.care),
    materialIds: d.materialIds,
    customizations: d.customizations,
    availability:
      d.availMode === "in_stock"
        ? { mode: "in_stock", qty: d.qty }
        : d.availMode === "made_to_order"
          ? { mode: "made_to_order", leadDays: d.leadDays }
          : { mode: "one_of_a_kind", sold: d.sold },
    printful: d.type === "printful" && d.printfulId.trim() ? { syncProductId: d.printfulId.trim() } : undefined,
    featured: d.featured,
    sort: d.sort,
    sample: d.sample,
    createdAt: d.createdAt ?? now,
    updatedAt: now,
  });
}
