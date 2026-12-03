import { describe, expect, it } from "vitest";
import { isUnprocessedImagePath, productImageSources, productImageSrc, publicImages } from "./product-image";

const config = { baseUrl: "https://media.example.test" };

describe("productImageSources", () => {
  it("keeps the seeded placeholders as single static URLs", () => {
    expect(productImageSources({ path: "/graphics/sample/product-1.svg", width: 800 }, config)).toEqual({ kind: "static", src: "/graphics/sample/product-1.svg" });
    expect(productImageSrc("/graphics/sample/product-1.svg", 1440, config)).toBe("/graphics/sample/product-1.svg");
  });

  it("builds src and both srcsets for a processed path, without upscaled widths", () => {
    const s = productImageSources({ path: "products/abc/9f2c", width: 700 }, config);
    expect(s).toEqual({
      kind: "media",
      src: "https://media.example.test/products/abc/9f2c-960.webp",
      webpSrcSet: "https://media.example.test/products/abc/9f2c-320.webp 320w, https://media.example.test/products/abc/9f2c-640.webp 640w",
      avifSrcSet: "https://media.example.test/products/abc/9f2c-320.avif 320w, https://media.example.test/products/abc/9f2c-640.avif 640w",
    });
    expect(productImageSources({ path: "products/abc/9f2c", width: 512 }, config)).toMatchObject({ src: "https://media.example.test/products/abc/9f2c-640.webp" });
    expect(productImageSrc("products/abc/9f2c", 1440, config)).toBe("https://media.example.test/products/abc/9f2c-1440.webp");
  });

  it("never renders an unprocessed upload", () => {
    expect(isUnprocessedImagePath("uploads/products/abc/9f2c.jpg")).toBe(true);
    expect(productImageSources({ path: "uploads/products/abc/9f2c.jpg" }, config)).toBeNull();
    expect(productImageSrc("uploads/products/abc/9f2c.jpg", 1440, config)).toBeUndefined();
    const images = [{ path: "uploads/products/a/1.jpg" }, { path: "products/a/2" }, { path: "/graphics/sample/product-2.svg" }];
    expect(publicImages(images).map((i) => i.path)).toEqual(["products/a/2", "/graphics/sample/product-2.svg"]);
  });
});
