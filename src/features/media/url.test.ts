import { describe, expect, it } from "vitest";
import { InvalidUploadPath, mediaPathFromUpload } from "./paths";
import { imageSources, mediaSrc, mediaUrl, MEDIA_WIDTHS, snapWidth, srcSet, variantObjectName } from "./url";

const config = { baseUrl: "https://media.example.test/" };

describe("mediaUrl", () => {
  it("builds the deterministic object URL", () => {
    expect(mediaUrl("products/abc/9f2c", 640, "avif", config)).toBe("https://media.example.test/products/abc/9f2c-640.avif");
    expect(variantObjectName("products/abc/9f2c", 640, "avif")).toBe("products/abc/9f2c-640.avif");
  });

  it("snaps an arbitrary width up to a published one", () => {
    expect(snapWidth(1)).toBe(320);
    expect(snapWidth(321)).toBe(640);
    expect(snapWidth(2048)).toBe(2048);
    expect(snapWidth(5000)).toBe(2048);
    expect(mediaUrl("p/x", 700, "webp", config)).toBe("https://media.example.test/p/x-960.webp");
  });

  it("returns static placeholders as they are", () => {
    expect(mediaUrl("/graphics/sample/product-1.svg", 640, "avif", config)).toBe("/graphics/sample/product-1.svg");
    expect(mediaSrc("/graphics/sample/product-1.svg", config)).toBe("/graphics/sample/product-1.svg");
    expect(srcSet("/graphics/sample/product-1.svg", "webp", { config })).toBeUndefined();
  });

  it("uses the storage emulator URL form when no base URL is set", () => {
    const url = mediaUrl("products/a/b", 320, "webp", { emulatorHost: "127.0.0.1:9199", bucket: "demo-media" });
    expect(url).toBe("http://127.0.0.1:9199/v0/b/demo-media/o/products%2Fa%2Fb-320.webp?alt=media");
  });

  it("falls back to the production media bucket", () => {
    expect(mediaUrl("p/x", 320, "webp", {})).toBe("https://storage.googleapis.com/tamara-design-media/p/x-320.webp");
  });
});

describe("srcSet", () => {
  it("lists every published width", () => {
    const value = srcSet("p/x", "avif", { config })!;
    const parts = value.split(", ");
    expect(parts).toHaveLength(MEDIA_WIDTHS.length);
    expect(parts[0]).toBe("https://media.example.test/p/x-320.avif 320w");
    expect(parts.at(-1)).toBe("https://media.example.test/p/x-2048.avif 2048w");
  });

  it("leaves out widths above the stored original width, keeping the smallest", () => {
    expect(srcSet("p/x", "webp", { config, maxWidth: 1000 })!.split(", ")).toHaveLength(3);
    expect(srcSet("p/x", "webp", { config, maxWidth: 100 })!.split(", ")).toHaveLength(1);
  });

  it("imageSources gives src and both srcsets", () => {
    const s = imageSources("p/x", { config });
    expect(s.src).toBe("https://media.example.test/p/x-960.webp");
    expect(s.avifSrcSet).toContain("-320.avif 320w");
    expect(s.webpSrcSet).toContain("-2048.webp 2048w");
    expect(imageSources("/graphics/a.svg", { config })).toEqual({ src: "/graphics/a.svg", avifSrcSet: undefined, webpSrcSet: undefined });
  });
});

describe("mediaPathFromUpload", () => {
  it("drops the prefix and the extension", () => {
    expect(mediaPathFromUpload("uploads/products/abc/9f2c.jpg")).toBe("products/abc/9f2c");
    expect(mediaPathFromUpload("uploads/x.HEIC")).toBe("x");
    expect(mediaPathFromUpload("uploads/a.b.c.png")).toBe("a.b.c");
  });

  it.each(["products/a.jpg", "/uploads/a.jpg", "uploads/", "uploads/../secret.jpg", "uploads/a/../b.jpg", "uploads//a.jpg", "uploads/a b.jpg", "uploads/.hidden", "uploads/" + "a".repeat(250)])(
    "refuses %s",
    (p) => {
      expect(() => mediaPathFromUpload(p)).toThrow(InvalidUploadPath);
    },
  );
});
