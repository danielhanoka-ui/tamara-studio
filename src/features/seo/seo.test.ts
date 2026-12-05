import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Product } from "@/core/schemas";
import { DISALLOWED_PATHS, robotsRules, sitemapEntries } from "./entries";
import { availabilityUrl, breadcrumbJsonLd, faqJsonLd, localBusinessJsonLd, offersFor, productJsonLd, serializeJsonLd } from "./jsonld";
import { pageMetadata } from "./metadata";

const BASE = "https://tamara.example";
const now = "2026-01-01T00:00:00.000Z";

function product(over: Partial<Product> = {}): Product {
  return Product.parse({
    id: "round-tray",
    type: "handmade",
    status: "published",
    slug: "round-epoxy-tray",
    name: "מגש אפוקסי עגול",
    description: "מגש הגשה עגול.",
    images: [{ path: "/graphics/sample/product-1.svg", width: 800, height: 1000, alt: "מגש" }],
    price: { mode: "fixed", amount: 120 },
    availability: { mode: "in_stock", qty: 3 },
    material: "אפוקסי",
    createdAt: now,
    updatedAt: now,
    ...over,
  });
}

describe("productJsonLd", () => {
  it("builds a fixed-price offer in ILS including VAT", () => {
    const j = productJsonLd(product(), { base: BASE });
    expect(j["@type"]).toBe("Product");
    expect(j.url).toBe(`${BASE}/p/round-epoxy-tray`);
    expect(j.image).toEqual([`${BASE}/graphics/sample/product-1.svg`]);
    expect(j.offers).toMatchObject({
      "@type": "Offer",
      price: "120.00",
      priceCurrency: "ILS",
      availability: "https://schema.org/InStock",
      priceSpecification: { valueAddedTaxIncluded: true, priceCurrency: "ILS" },
    });
  });

  it("uses an AggregateOffer with lowPrice for a 'from' price", () => {
    const j = productJsonLd(product({ price: { mode: "from", amount: 180 } }), { base: BASE });
    expect(j.offers).toMatchObject({ "@type": "AggregateOffer", lowPrice: "180.00", priceCurrency: "ILS" });
    expect(j.offers).not.toHaveProperty("price");
  });

  it("has no offers for a quote price", () => {
    expect(productJsonLd(product({ price: { mode: "quote" } }), { base: BASE })).not.toHaveProperty("offers");
  });

  it("builds processed image URLs from the media path", () => {
    const j = productJsonLd(product({ images: [{ path: "products/a/b", width: 10, height: 10, alt: "x" }] }), { base: BASE });
    expect(j.image).toEqual([expect.stringMatching(/products\/a\/b-1440\.webp$/)]);
  });

  it("leaves out fields that are empty", () => {
    const j = productJsonLd(product({ description: "", images: [], material: undefined }), { base: BASE });
    expect(j).not.toHaveProperty("description");
    expect(j).not.toHaveProperty("image");
    expect(j).not.toHaveProperty("material");
  });
});

describe("availability mapping", () => {
  it("covers the three modes", () => {
    expect(availabilityUrl({ mode: "in_stock", qty: 2 })).toBe("https://schema.org/InStock");
    expect(availabilityUrl({ mode: "in_stock", qty: 0 })).toBe("https://schema.org/OutOfStock");
    expect(availabilityUrl({ mode: "made_to_order", leadDays: 7 })).toBe("https://schema.org/MadeToOrder");
    expect(availabilityUrl({ mode: "one_of_a_kind", sold: false })).toBe("https://schema.org/InStock");
    expect(availabilityUrl({ mode: "one_of_a_kind", sold: true })).toBe("https://schema.org/SoldOut");
  });
  it("offersFor is undefined for quote", () => {
    expect(offersFor({ mode: "quote" }, { mode: "in_stock", qty: 1 }, BASE)).toBeUndefined();
  });
});

describe("localBusinessJsonLd", () => {
  const j = localBusinessJsonLd({ base: BASE });
  it("is a service-area business in Hadera with no street address", () => {
    expect(j["@type"]).toBe("LocalBusiness");
    expect(j.areaServed).toEqual({ "@type": "City", name: "חדרה" });
    const text = JSON.stringify(j);
    expect(text).not.toContain("streetAddress");
    expect(text).not.toContain("postalCode");
    expect(text).not.toContain("geo");
    expect(j.address).toEqual({ "@type": "PostalAddress", addressLocality: "חדרה", addressCountry: "IL" });
  });
  it("includes sameAs only when given", () => {
    expect(j).not.toHaveProperty("sameAs");
    expect(localBusinessJsonLd({ base: BASE, sameAs: ["https://instagram.com/x"] }).sameAs).toEqual(["https://instagram.com/x"]);
  });
});

describe("breadcrumbs and FAQ", () => {
  it("numbers breadcrumb items from 1 with absolute URLs", () => {
    const j = breadcrumbJsonLd([{ name: "בית", path: "/" }, { name: "חנות", path: "/shop" }], { base: BASE });
    expect(j.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "בית", item: `${BASE}/` },
      { "@type": "ListItem", position: 2, name: "חנות", item: `${BASE}/shop` },
    ]);
  });
  it("maps questions and answers", () => {
    const j = faqJsonLd([{ question: "כמה זמן?", answer: "שבוע." }]);
    expect(j["@type"]).toBe("FAQPage");
    expect(j.mainEntity).toEqual([{ "@type": "Question", name: "כמה זמן?", acceptedAnswer: { "@type": "Answer", text: "שבוע." } }]);
  });
});

describe("serializeJsonLd", () => {
  it("cannot close the script block or open a comment", () => {
    const out = serializeJsonLd(productJsonLd(product({ name: "</script><script>alert(1)</script><!-- &  " }), { base: BASE }));
    expect(out).not.toContain("<");
    expect(out).not.toContain(">");
    expect(out).not.toContain(" ");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script><!-- &  ");
  });
});

describe("sitemap and robots", () => {
  afterEach(() => vi.unstubAllEnvs());
  const products = [product(), product({ id: "d", slug: "draft-bowl", status: "draft" })];
  const categories = [{ id: "judaica", slug: "judaica", name: "יודאיקה", blurb: "", sort: 1 }];
  const urls = sitemapEntries({ products, categories, base: BASE }).map((e) => e.url);

  it("lists home, shop, categories and published products only", () => {
    expect(urls).toEqual([`${BASE}/`, `${BASE}/shop`, `${BASE}/c/judaica`, `${BASE}/p/round-epoxy-tray`]);
  });
  it("excludes drafts, legal drafts and private areas", () => {
    for (const bad of ["draft-bowl", "/terms", "/privacy", "/returns", "/accessibility", "/i/", "/o/", "/admin", "/dev", "/list"]) {
      expect(urls.some((u) => u.includes(bad)), bad).toBe(false);
    }
  });
  it("robots disallows the private areas and points at the sitemap when indexing is on", () => {
    const r = robotsRules(BASE, true);
    expect(r.rules).toEqual([{ userAgent: "*", allow: "/", disallow: [...DISALLOWED_PATHS] }]);
    for (const p of ["/admin", "/api", "/dev", "/i", "/o", "/list"]) expect(DISALLOWED_PATHS.some((d) => d.startsWith(p))).toBe(true);
    expect(r.sitemap).toBe(`${BASE}/sitemap.xml`);
  });
  it("robots shuts every crawler out of the whole site, without a sitemap, when indexing is off", () => {
    const r = robotsRules(BASE, false);
    expect(r).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
  });
  it("robots follows SITE_INDEXING and is off unless it is exactly on", () => {
    vi.stubEnv("SITE_INDEXING", "on");
    expect(robotsRules(BASE).sitemap).toBe(`${BASE}/sitemap.xml`);
    for (const value of ["off", "", "yes", "1"]) {
      vi.stubEnv("SITE_INDEXING", value);
      expect(robotsRules(BASE).rules, value).toEqual([{ userAgent: "*", disallow: "/" }]);
    }
  });
});

describe("pageMetadata with indexing on", () => {
  beforeEach(() => vi.stubEnv("SITE_INDEXING", "on"));
  afterEach(() => vi.unstubAllEnvs());

  it("fills canonical, Open Graph and Twitter with the default image", () => {
    const m = pageMetadata({ title: "מגש", description: "תיאור", path: "/p/x" });
    expect(m.alternates?.canonical).toBe("/p/x");
    expect(m.openGraph).toMatchObject({ type: "website", locale: "he_IL", url: "/p/x", title: expect.stringContaining("מגש"), images: [{ url: "/og/default.png", width: 1200, height: 630 }] });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", images: ["/og/default.png"] });
    expect(m.robots).toBeUndefined();
  });
  it("accepts absolute titles, custom images and noindex", () => {
    const m = pageMetadata({ title: { absolute: "בית" }, description: "d", path: "/", image: { url: "https://x/y.webp", width: 10, height: 20, alt: "a" }, noindex: true });
    expect(m.openGraph).toMatchObject({ title: "בית", images: [{ url: "https://x/y.webp", width: 10, height: 20, alt: "a" }] });
    expect(m.robots).toEqual({ index: false, follow: false });
  });
});

describe("pageMetadata with indexing off", () => {
  beforeEach(() => vi.stubEnv("SITE_INDEXING", "off"));
  afterEach(() => vi.unstubAllEnvs());

  it("makes every page noindex, nofollow, with or without noindex", () => {
    expect(pageMetadata({ title: "מגש", description: "d", path: "/p/x" }).robots).toEqual({ index: false, follow: false });
    expect(pageMetadata({ title: "מגש", description: "d", path: "/p/x", noindex: true }).robots).toEqual({ index: false, follow: false });
  });
});
