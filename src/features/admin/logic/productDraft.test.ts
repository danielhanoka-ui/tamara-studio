import { describe, expect, it } from "vitest";
import { draftErrors, draftFromProduct, effectiveSlug, emptyDraft, productFromDraft } from "./productDraft";

const NOW = "2026-11-29T10:00:00.000Z";

function filled() {
  return {
    ...emptyDraft("abc", 9),
    type: "handmade" as const,
    name: "מגש עגול",
    priceAmount: 150,
    images: [{ path: "products/abc/x", width: 800, height: 1000, alt: "מגש", dominantColor: "#3f7cac" }],
  };
}

describe("product draft", () => {
  it("derives the slug from the name until it is edited", () => {
    const d = filled();
    expect(effectiveSlug(d)).toBe("mgsh-agol");
    expect(effectiveSlug({ ...d, slug: "tray", slugEdited: true })).toBe("tray");
  });

  it("lists what is missing, and needs a photo only to publish", () => {
    const e = draftErrors(emptyDraft("abc", 1), new Set(), true);
    expect(Object.keys(e).sort()).toEqual(["name", "photos", "price", "type"]);
    expect(draftErrors(filled(), new Set(), true)).toEqual({});
    expect(draftErrors({ ...filled(), images: [] }, new Set(), false)).toEqual({});
  });

  it("can save a photo that was not processed as a draft, but not publish it", () => {
    const d = { ...filled(), images: [{ path: "uploads/products/abc/x.jpg", width: 800, height: 1000, alt: "מגש" }] };
    expect(draftErrors(d, new Set(), false)).toEqual({});
    expect(draftErrors(d, new Set(), true).photos).toBeTruthy();
  });

  it("refuses a taken slug, a missing alt text and an unnamed customization", () => {
    const d = filled();
    expect(draftErrors(d, new Set(["mgsh-agol"]), false).slug).toBeTruthy();
    expect(draftErrors({ ...d, images: [{ ...d.images[0]!, alt: " " }] }, new Set(), false).images).toBeTruthy();
    expect(draftErrors({ ...d, customizations: [{ key: "x", label: "", type: "text", required: false }] }, new Set(), false).customizations).toBeTruthy();
  });

  it("produces a schema-valid product and round-trips", () => {
    const p = productFromDraft({ ...filled(), availMode: "in_stock", qty: 3, material: " אפוקסי " }, "published", NOW);
    expect(p).toMatchObject({ id: "abc", status: "published", slug: "mgsh-agol", price: { mode: "fixed", amount: 150 }, availability: { mode: "in_stock", qty: 3 }, material: "אפוקסי", createdAt: NOW });
    expect(p.includes).toBeUndefined();
    const again = productFromDraft(draftFromProduct(p), "published", NOW);
    expect(again).toEqual(p);
  });

  it("drops the amount for 'price on request'", () => {
    expect(productFromDraft({ ...filled(), priceMode: "quote" }, "draft", NOW).price).toEqual({ mode: "quote" });
  });
});
