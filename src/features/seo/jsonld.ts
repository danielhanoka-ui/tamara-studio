/**
 * Schema.org JSON-LD builders. Pure functions: data in, plain objects out (docs/01 section 1.10).
 * Prices are in ILS and include VAT. Nothing here invents data: a field that is not known is left out.
 */
import { site } from "@/core/site";
import type { Availability, Price, Product } from "@/core/schemas";
import { productImageSrc, publicImages } from "@/features/media/product-image";
import { isStaticAsset } from "@/features/media/url";

export type JsonLdObject = { "@context": "https://schema.org"; "@type": string; [key: string]: unknown };

const CONTEXT = "https://schema.org" as const;

/** Absolute URL on this site for a path such as `/p/round-epoxy-tray`. */
export function absoluteUrl(path: string, base: string = site.url): string {
  return `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Absolute URL of a product image: a placeholder lives on this site, a processed image in the media bucket. */
export function imageUrl(path: string, base: string = site.url): string {
  const src = productImageSrc(path, 1440) ?? "";
  return isStaticAsset(src) ? absoluteUrl(src, base) : src;
}

const AVAILABILITY = {
  InStock: "https://schema.org/InStock",
  OutOfStock: "https://schema.org/OutOfStock",
  SoldOut: "https://schema.org/SoldOut",
  MadeToOrder: "https://schema.org/MadeToOrder",
} as const;

/**
 * Maps the three availability modes. in_stock: InStock while qty > 0, else OutOfStock. made_to_order: MadeToOrder
 * (schema.org lists it; Google's merchant documentation does not, so it may be reported as unrecognised there).
 * one_of_a_kind: InStock until sold, then SoldOut.
 */
export function availabilityUrl(a: Availability): string {
  switch (a.mode) {
    case "in_stock":
      return a.qty > 0 ? AVAILABILITY.InStock : AVAILABILITY.OutOfStock;
    case "made_to_order":
      return AVAILABILITY.MadeToOrder;
    case "one_of_a_kind":
      return a.sold ? AVAILABILITY.SoldOut : AVAILABILITY.InStock;
  }
}

function money(amount: number): string {
  return amount.toFixed(2);
}

/** `offers` for a fixed price (Offer) or a "from" price (AggregateOffer with `lowPrice`). Undefined for "quote". */
export function offersFor(price: Price, availability: Availability, url: string): Record<string, unknown> | undefined {
  if (price.mode === "quote") return undefined;
  const spec = { "@type": "UnitPriceSpecification", price: money(price.amount), priceCurrency: "ILS", valueAddedTaxIncluded: true };
  if (price.mode === "fixed") {
    return { "@type": "Offer", url, price: money(price.amount), priceCurrency: "ILS", priceSpecification: spec, availability: availabilityUrl(availability) };
  }
  return { "@type": "AggregateOffer", url, lowPrice: money(price.amount), priceCurrency: "ILS", offerCount: 1, availability: availabilityUrl(availability) };
}

export function productJsonLd(product: Product, options: { base?: string } = {}): JsonLdObject {
  const base = options.base ?? site.url;
  const url = absoluteUrl(`/p/${product.slug}`, base);
  const offers = offersFor(product.price, product.availability, url);
  const images = publicImages(product.images);
  return {
    "@context": CONTEXT,
    "@type": "Product",
    name: product.name,
    ...(product.description ? { description: product.description } : {}),
    sku: product.id,
    url,
    ...(images.length ? { image: images.map((i) => imageUrl(i.path, base)) } : {}),
    ...(product.material ? { material: product.material } : {}),
    brand: { "@type": "Brand", name: site.name },
    ...(offers ? { offers } : {}),
  };
}

/**
 * A service-area business in Hadera. There is deliberately no street address (the studio is in the owner's
 * home): only the city, country and the area served.
 */
export function localBusinessJsonLd(options: { base?: string; sameAs?: string[] } = {}): JsonLdObject {
  const base = options.base ?? site.url;
  const sameAs = options.sameAs?.filter(Boolean) ?? [];
  return {
    "@context": CONTEXT,
    "@type": "LocalBusiness",
    "@id": `${absoluteUrl("/", base)}#business`,
    name: site.name,
    alternateName: site.nameLatin,
    description: site.description,
    url: absoluteUrl("/", base),
    telephone: `+${site.whatsappNumber}`,
    email: site.email,
    image: absoluteUrl("/og/default.png", base),
    address: { "@type": "PostalAddress", addressLocality: site.city, addressCountry: "IL" },
    areaServed: { "@type": "City", name: site.city },
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export type Crumb = { name: string; /** Path on this site, e.g. `/shop`. */ path: string };

export function breadcrumbJsonLd(crumbs: readonly Crumb[], options: { base?: string } = {}): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.path, options.base) })),
  };
}

export type FaqItem = { question: string; answer: string };

export function faqJsonLd(items: readonly FaqItem[]): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "FAQPage",
    mainEntity: items.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })),
  };
}

/**
 * Serialises for a `<script type="application/ld+json">`. Escapes `<`, `>` and `&` (so `</script>` or `<!--` in a
 * product name cannot end the script block) and the JS line separators U+2028/2029.
 */
export function serializeJsonLd(data: JsonLdObject | readonly JsonLdObject[]): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .split(String.fromCharCode(0x2028))
    .join("\\u2028")
    .split(String.fromCharCode(0x2029))
    .join("\\u2029");
}
