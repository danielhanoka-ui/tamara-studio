import { describe, expect, it } from "vitest";
import type { Category, Material, Product } from "@/core/schemas";
import { applyFilters, filterChips, filterHref, isReadyToShip, materialKeys, parseFilters } from "@/features/catalog/filters";
import { careText, colorOptions, foodContactNote, inquiryItemFor, priceLine, quoteText, relatedProducts } from "@/features/catalog/product";

const now = "2026-11-01T00:00:00.000Z";
const categories: Category[] = [
  { id: "home-decor", slug: "home-decor", name: "עיצוב לבית", blurb: "", sort: 1 },
  { id: "judaica", slug: "judaica", name: "יודאיקה", blurb: "", sort: 2 },
];
const colors: Material[] = [
  { id: "sea-blue", name: "כחול ים", kind: "pigment", color: "#3F7CAC", available: true, sort: 1 },
  { id: "sage", name: "ירוק מרווה", kind: "pigment", color: "#8DA487", available: true, sort: 2 },
];
function product(p: Partial<Product> & Pick<Product, "id">): Product {
  return {
    type: "handmade",
    status: "published",
    slug: p.id,
    name: p.id,
    description: "",
    categoryIds: [],
    images: [],
    price: { mode: "fixed", amount: 100 },
    materialIds: [],
    customizations: [],
    availability: { mode: "made_to_order", leadDays: 7 },
    featured: false,
    sort: 0,
    sample: true,
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}
const tray = product({ id: "tray", material: "אפוקסי", categoryIds: ["home-decor"], materialIds: ["sea-blue", "plum"], sort: 1 });
const vase = product({ id: "vase", material: "גבס", categoryIds: ["home-decor"], materialIds: ["sage"], availability: { mode: "in_stock", qty: 2 }, sort: 2 });
const sticks = product({ id: "sticks", material: "גבס ואפוקסי", categoryIds: ["judaica", "home-decor"], materialIds: ["sage"], sort: 3 });
const all = [tray, vase, sticks];

describe("filters", () => {
  it("parses known values only", () => {
    expect(parseFilters({ cat: "judaica", material: "plaster", color: "sage", ready: "1" }, { categories, colors })).toEqual({ cat: "judaica", material: "plaster", color: "sage", ready: true });
    expect(parseFilters({ cat: "nope", material: "wood", color: "plum", ready: "yes" }, { categories, colors })).toEqual({});
    expect(parseFilters({ cat: ["judaica", "home-decor"] }, { categories, colors })).toEqual({ cat: "judaica" });
  });

  it("reads materials from the free-text field and readiness from availability", () => {
    expect(materialKeys(sticks)).toEqual(["epoxy", "plaster"]);
    expect(isReadyToShip(vase)).toBe(true);
    expect(isReadyToShip(tray)).toBe(false);
    expect(isReadyToShip(product({ id: "x", availability: { mode: "one_of_a_kind", sold: false } }))).toBe(true);
    expect(isReadyToShip(product({ id: "y", availability: { mode: "in_stock", qty: 0 } }))).toBe(false);
  });

  it("combines dimensions", () => {
    expect(applyFilters(all, { cat: "judaica" }, categories).map((p) => p.id)).toEqual(["sticks"]);
    expect(applyFilters(all, { material: "plaster", color: "sage" }, categories).map((p) => p.id)).toEqual(["vase", "sticks"]);
    expect(applyFilters(all, { material: "plaster", ready: true }, categories).map((p) => p.id)).toEqual(["vase"]);
  });

  it("toggles one dimension in the URL and keeps the others", () => {
    expect(filterHref("/shop", {}, { color: "sage" })).toBe("/shop?color=sage");
    expect(filterHref("/shop", { color: "sage", ready: true }, { color: "sage" })).toBe("/shop?ready=1");
    expect(filterHref("/c/judaica", { color: "sage" }, { material: "epoxy" })).toBe("/c/judaica?material=epoxy&color=sage");
  });

  it("offers only chips that match something in scope", () => {
    const chips = filterChips({ basePath: "/c/judaica", filters: {}, scope: [sticks], categories, colors, showCategories: false });
    expect(chips.map((c) => c.label)).toEqual(["הכל", "אפוקסי", "גבס", "ירוק מרווה"]);
    expect(chips[0]!.selected).toBe(true);
  });
});

describe("product page", () => {
  it("price lines say VAT is included, or ask for a quote", () => {
    expect(priceLine({ mode: "from", amount: 180 })).toBe("החל מ־₪180, כולל מע״מ");
    expect(priceLine({ mode: "fixed", amount: 120 })).toBe("₪120, כולל מע״מ");
    expect(priceLine({ mode: "quote" })).toBe("מחיר לפי התאמה, אשמח לתת הצעה");
  });

  it("offers only colours that are both on the product and available on the board", () => {
    expect(colorOptions(tray, colors).map((m) => m.id)).toEqual(["sea-blue"]);
    expect(colorOptions(tray, [...colors, { ...colors[0]!, id: "plum", available: false }]).map((m) => m.id)).toEqual(["sea-blue"]);
  });

  it("builds the inquiry item from the visitor's choices, leaving empty ones out", () => {
    const p = { ...tray, customizations: [
      { key: "גוון", label: "גוון", type: "color" as const, required: true },
      { key: "הקדשה", label: "הקדשה", type: "text" as const, required: false, maxLength: 24 },
      { key: "מידה", label: "מידה", type: "choice" as const, required: false, options: ["קטן", "גדול"] },
    ] };
    expect(inquiryItemFor(p, { גוון: "sea-blue", הקדשה: " משפחת כהן ", מידה: "" }, colors)).toEqual({
      productId: "tray",
      productName: "tray",
      productSlug: "tray",
      choices: { גוון: "כחול ים", הקדשה: "״משפחת כהן״" },
      qty: 1,
    });
    expect(inquiryItemFor(p, { גוון: "plum" }, colors).choices).toEqual({});
    expect(quoteText("״כהן״")).toBe("״כהן״");
  });

  it("relates items by shared category", () => {
    expect(relatedProducts(sticks, all).map((p) => p.id)).toEqual(["tray", "vase"]);
    expect(relatedProducts(product({ id: "lonely", categoryIds: ["gifts"] }), all)).toEqual([]);
  });

  it("falls back to care text by material", () => {
    expect(careText(vase)).toContain("גבס");
    expect(careText({ ...vase, care: "משהו אחר" })).toBe("משהו אחר");
  });

  it("puts the terms' food-contact line on epoxy items only (docs/legal/01 section 8.2)", () => {
    expect(foodContactNote({ material: "אפוקסי", type: "handmade" })).toBe("לא מיועד למגע ישיר עם מזון, לחום, למיקרוגל או למדיח.");
    expect(foodContactNote({ material: "גבס ואפוקסי", type: "handmade" })).toContain("מזון");
    expect(foodContactNote({ material: "גבס", type: "handmade" })).toBeNull();
    expect(foodContactNote({ material: undefined, type: "printful" })).toBeNull();
  });
});
