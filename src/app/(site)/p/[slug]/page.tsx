import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Accordion } from "@/components/ui/Accordion";
import { AvailabilityTag, SourceTag } from "@/components/ui/Tag";
import { Band } from "@/components/ui/Band";
import { Note } from "@/components/ui/Notice";
import { Title } from "@/components/ui/Typography";
import { site } from "@/core/site";
import { pickReplySettings } from "@/features/inquiry/reply-time";
import { productImageSrc } from "@/features/inquiry/images";
import { ProductRows } from "@/features/catalog/CatalogList";
import { getAvailableColors, getCatalogProduct, getCatalogProducts, getSiteSettings } from "@/features/catalog/data";
import { Gallery } from "@/features/catalog/Gallery";
import { PriceText } from "@/features/catalog/Price";
import { careText, colorOptions, customizationSummary, foodContactNote, priceLine, relatedProducts } from "@/features/catalog/product";
import { ProductOptions } from "@/features/catalog/ProductOptions";
import { TrackView } from "@/features/catalog/TrackView";
import { breadcrumbJsonLd, JsonLd, pageMetadata, productJsonLd } from "@/features/seo";

/** Regenerated at most once a minute from the catalog cache (docs/06 section 6.4). */
export const revalidate = 60;

/** Rendered on the first visit, then cached; none are built ahead. */
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function load(slug: string) {
  if (!SLUG.test(slug) || slug.length > 120) return null;
  return getCatalogProduct(slug);
}

/** Visible trail and BreadcrumbList: home, the catalog, the product. */
function crumbs(product: { name: string; slug: string }) {
  return [
    { name: "דף הבית", path: "/" },
    { name: "כל העבודות", path: "/shop" },
    { name: product.name, path: `/p/${product.slug}` },
  ];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await load((await params).slug);
  // Drafts and hidden products are not served at all (published only), so they answer 404 with noindex.
  if (!product) return { title: "לא נמצא", robots: { index: false, follow: false } };
  const img = product.images[0];
  const imgUrl = img ? productImageSrc(img.path) : undefined;
  return pageMetadata({
    title: product.name,
    description: product.description || site.description,
    path: `/p/${product.slug}`,
    ...(img && imgUrl ? { image: { url: imgUrl, width: img.width, height: img.height, alt: img.alt } } : {}),
  });
}

export default async function ProductPage({ params }: Props) {
  const product = await load((await params).slug);
  if (!product) notFound();
  const [available, all, settings] = await Promise.all([getAvailableColors(), getCatalogProducts(), getSiteSettings()]);
  const colors = colorOptions(product, available);
  const related = relatedProducts(product, all);
  const images = product.images;
  const printful = product.type === "printful";
  const adjustments = customizationSummary(product, colors);
  const img = product.images[0];
  const food = foodContactNote(product);

  const details = [
    {
      id: "material",
      title: "חומר ומידות",
      content: (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 border-t border-line">
          {product.material ? (
            <>
              <dt className="border-b border-line py-2 text-fg-2">חומר</dt>
              <dd className="border-b border-line py-2 text-fg">{product.material}</dd>
            </>
          ) : null}
          {product.dimensions ? (
            <>
              <dt className="border-b border-line py-2 text-fg-2">מידות</dt>
              <dd className="border-b border-line py-2 text-fg">{product.dimensions}</dd>
            </>
          ) : null}
          {!product.material && !product.dimensions ? <dd className="col-span-2 py-2">אשמח לפרט בשיחה.</dd> : null}
        </dl>
      ),
    },
    {
      id: "custom",
      title: "התאמות אפשריות",
      content: adjustments.length ? (
        <ul className="list-disc space-y-1 ps-5 marker:text-fg-2">
          {adjustments.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      ) : (
        <p>הפריט מגיע כפי שהוא. רעיון לשינוי? אפשר לכתוב לי.</p>
      ),
    },
    { id: "care", title: "טיפול ושמירה", content: <p>{careText(product)}</p> },
    {
      id: "delivery",
      title: "מסירה ותשלום",
      content: (
        <p>
          {printful ? (
            <>
              המוצר מיוצר ונשלח ישירות על ידי <bdi dir="ltr">Printful</bdi>.{" "}
            </>
          ) : (
            "איסוף בתיאום בחדרה, או משלוח לכל הארץ. "
          )}
          {settings.shipping.cost != null && !printful ? (
            <>
              המשלוח עולה{" "}
              <bdi dir="ltr" className="figures">
                ₪{settings.shipping.cost}
              </bdi>
              .{" "}
            </>
          ) : null}
          את התשלום והמסירה מתאמים יחד בשיחה.{" "}
          <Link href="/delivery" className="font-semibold text-fg">
            כל הפרטים
          </Link>
        </p>
      ),
    },
  ];

  return (
    <>
      <JsonLd data={[productJsonLd(product), breadcrumbJsonLd(crumbs(product))]} />
      <TrackView itemId={product.id} categoryId={product.categoryIds[0]} priceMode={product.price.mode} />
      <Band ground="paper" padded={false} className="pt-4 pb-[clamp(3rem,6vw,6rem)] main:pt-8">
        <div className="mx-auto max-w-[var(--container)]">
          <nav aria-label="מיקום באתר" className="mb-6 text-small text-fg-2 main:mb-10">
            <Link href="/shop" className="inline-flex min-h-11 items-center">
              כל העבודות
            </Link>
          </nav>
          <div className="grid gap-x-[var(--gutter)] gap-y-12 main:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
            <div className="min-w-0 pt-2">
              {/* No picture yet: no empty slot either (docs/design/00 section 12, pitfall 7). */}
              {images.length ? <Gallery images={images} name={product.name} /> : null}
            </div>

            <div className="flex min-w-0 flex-col gap-10">
              <div className="flex flex-col gap-4">
                <Title as="h1">{product.name}</Title>
                <p className="font-display text-subtitle font-semibold text-fg" data-testid="price">
                  <PriceText text={priceLine(product.price)} />
                </p>
                {product.includes ? (
                  <p className="text-fg-2">
                    <span className="font-semibold text-fg">כלול במחיר:</span> {product.includes}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <SourceTag type={product.type} long />
                  <AvailabilityTag availability={product.availability} long />
                </div>
                {product.description ? <p className="mt-2 max-w-[34em] text-lead leading-[1.55] text-fg-2">{product.description}</p> : null}
              </div>

              <ProductOptions
                product={{ id: product.id, slug: product.slug, name: product.name, customizations: product.customizations, image: img ? { path: img.path, alt: img.alt } : undefined }}
                colors={colors}
                reply={pickReplySettings(settings)}
              />

              <Accordion items={details} />

              <Note className="flex flex-col gap-2">
                <span>{printful ? "הגוונים בתמונה להמחשה, וייתכן הבדל קטן במוצר המודפס." : "כל יציקה יוצאת מעט שונה. הגוונים בתמונה להמחשה."}</span>
                {food ? (
                  <span className="font-medium text-fg" data-testid="food-contact">
                    {food}
                  </span>
                ) : null}
              </Note>
            </div>
          </div>
        </div>
      </Band>

      {related.length ? (
        <Band ground="paper" padded={false} aria-labelledby="related" className="pb-[clamp(9rem,12vw,12rem)]">
          <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-8 border-t-[1.5px] border-fg pt-6 main:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <Title id="related">פריטים שמתאימים יחד</Title>
            <ProductRows products={related} labelledBy="related" />
          </div>
        </Band>
      ) : (
        <div aria-hidden="true" className="h-36" />
      )}
    </>
  );
}
