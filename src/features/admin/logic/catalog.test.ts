import { describe, expect, it } from "vitest";
import {
  canDeleteProduct,
  categoryErrors,
  isHomeBandCategory,
  missingHomeBandCategories,
  moveItem,
  newCategoryId,
  nextCategorySort,
  productCounts,
  productsPhrase,
  resortedCategories,
  withoutCategory,
} from "./catalog";
import { slugify } from "./slug";

describe("category validation", () => {
  const others = [{ slug: "judaica" }, { slug: "gifts" }];

  it("accepts a name, a free slug and a short description", () => {
    expect(categoryErrors({ name: "עיצוב לבית", slug: "home-decor", blurb: "מגשים ותחתיות" }, others)).toEqual({});
  });

  it("needs a name of up to 40 characters", () => {
    expect(categoryErrors({ name: "  ", slug: "x", blurb: "" }, others).name).toBe("צריך שם לקטגוריה");
    expect(categoryErrors({ name: "א".repeat(41), slug: "x", blurb: "" }, others).name).toBe("עד 40 תווים");
  });

  it("needs a valid slug that no other category uses", () => {
    expect(categoryErrors({ name: "מתנות", slug: "", blurb: "" }, others).slug).toBe("צריך כתובת");
    expect(categoryErrors({ name: "מתנות", slug: "Gifts!", blurb: "" }, others).slug).toBe("רק אותיות לטיניות קטנות, ספרות ומקפים");
    expect(categoryErrors({ name: "מתנות", slug: "gifts", blurb: "" }, others).slug).toBe("הכתובת הזו כבר בשימוש בקטגוריה אחרת");
    // The category being edited is not among `others`, so keeping its own slug is fine.
    expect(categoryErrors({ name: "מתנות", slug: "gifts", blurb: "" }, [{ slug: "judaica" }])).toEqual({});
  });

  it("caps the description at 200 characters", () => {
    expect(categoryErrors({ name: "מתנות", slug: "presents", blurb: "א".repeat(201) }, others).blurb).toBe("עד 200 תווים");
  });

  it("derives a slug from a Hebrew name with the product slug helper", () => {
    const slug = slugify("מתנות לחג");
    expect(categoryErrors({ name: "מתנות לחג", slug, blurb: "" }, others)).toEqual({});
  });
});

describe("category ids and order", () => {
  it("uses the slug as the id, numbered when that id exists", () => {
    expect(newCategoryId("gifts", [])).toBe("gifts");
    expect(newCategoryId("gifts", ["gifts", "gifts-2"])).toBe("gifts-3");
  });

  it("adds a new category after the last one", () => {
    expect(nextCategorySort([])).toBe(1);
    expect(nextCategorySort([{ sort: 3 }, { sort: 1 }])).toBe(4);
  });

  it("moves an item up or down and ignores moves past either end", () => {
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 3)).toEqual(["a", "b", "c"]);
  });

  it("renumbers only the categories whose position changed", () => {
    const list = [
      { id: "c", sort: 3 },
      { id: "a", sort: 1 },
      { id: "b", sort: 3 },
    ];
    expect(resortedCategories(list)).toEqual([
      { id: "c", sort: 1 },
      { id: "a", sort: 2 },
    ]);
    expect(resortedCategories([{ id: "a", sort: 1 }])).toEqual([]);
  });

  it("knows which categories the home page shows by id", () => {
    expect(isHomeBandCategory("judaica")).toBe(true);
    expect(isHomeBandCategory("gifts")).toBe(false);
  });
});

describe("products in a category", () => {
  const products = [
    { id: "p1", status: "published" as const, categoryIds: ["home-decor", "gifts"] },
    { id: "p2", status: "hidden" as const, categoryIds: ["gifts"] },
    { id: "p3", status: "draft" as const, categoryIds: ["judaica"] },
    { id: "p4", status: "published" as const, categoryIds: [] },
  ];

  it("counts every product and the published ones per category", () => {
    const counts = productCounts(products);
    expect(counts.get("gifts")).toEqual({ total: 2, published: 1 });
    expect(counts.get("judaica")).toEqual({ total: 1, published: 0 });
    expect(counts.get("unknown")).toBeUndefined();
  });

  it("counts a product once even if its list repeats an id", () => {
    expect(productCounts([{ status: "draft", categoryIds: ["x", "x"] }]).get("x")).toEqual({ total: 1, published: 0 });
  });

  it("says how many in Hebrew", () => {
    expect(productsPhrase(0)).toBe("אין מוצרים");
    expect(productsPhrase(1)).toBe("מוצר אחד");
    expect(productsPhrase(4)).toBe("4 מוצרים");
  });

  it("removes a deleted category from exactly the products that carry it", () => {
    expect(withoutCategory(products, "gifts")).toEqual([
      { id: "p1", status: "published", categoryIds: ["home-decor"] },
      { id: "p2", status: "hidden", categoryIds: [] },
    ]);
    expect(withoutCategory(products, "unknown")).toEqual([]);
    // The input is left as it was.
    expect(products[0]!.categoryIds).toEqual(["home-decor", "gifts"]);
  });
});

describe("deleting a product", () => {
  it("is allowed for drafts and hidden products, not for published ones", () => {
    expect(canDeleteProduct({ status: "draft" })).toBe(true);
    expect(canDeleteProduct({ status: "hidden" })).toBe(true);
    expect(canDeleteProduct({ status: "published" })).toBe(false);
  });
});

describe("missingHomeBandCategories", () => {
  const cat = (id: string, sort: number, slug = id) => ({ id, slug, name: id, blurb: "", sort });

  it("offers both home band categories when there are none, after the existing order", () => {
    const missing = missingHomeBandCategories([cat("gifts", 4)]);
    expect(missing.map((c) => [c.id, c.slug, c.sort])).toEqual([
      ["home-decor", "home-decor", 5],
      ["judaica", "judaica", 6],
    ]);
    expect(missing[0]?.name).toBe("עיצוב לבית");
  });

  it("offers only the one that is missing, and nothing when both exist", () => {
    expect(missingHomeBandCategories([cat("home-decor", 1)]).map((c) => c.id)).toEqual(["judaica"]);
    expect(missingHomeBandCategories([cat("home-decor", 1), cat("judaica", 2)])).toEqual([]);
  });

  it("leaves out a home band category whose address another category already uses", () => {
    expect(missingHomeBandCategories([cat("other", 1, "judaica")]).map((c) => c.id)).toEqual(["home-decor"]);
  });
});
