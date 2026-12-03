import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { ImageRejected, processImage } from "./process";
import { MEDIA_WIDTHS } from "./url";

const GPS = {
  GPSLatitudeRef: "N",
  GPSLatitude: "32/1 26/1 0/1",
  GPSLongitudeRef: "E",
  GPSLongitude: "34/1 54/1 0/1",
};

/** A JPEG that carries a camera make, a GPS position and an orientation of 6 (rotate 90 degrees). */
async function photoWithGps(width = 1200, height = 800, withGps = true): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: "#c83838" } })
    .jpeg()
    .withExif({ IFD0: { Make: "TestCam", Software: "fixture" }, ...(withGps ? { IFD3: GPS } : {}) })
    .withMetadata({ orientation: 6 })
    .toBuffer();
}

describe("fixture", () => {
  it("really carries GPS EXIF (otherwise the privacy test below proves nothing)", async () => {
    const withGps = (await sharp(await photoWithGps()).metadata()).exif;
    const without = (await sharp(await photoWithGps(1200, 800, false)).metadata()).exif;
    expect(withGps).toBeDefined();
    expect(without).toBeDefined();
    expect(withGps!.length).toBeGreaterThan(without!.length);
  });
});

describe("processImage", () => {
  let result: Awaited<ReturnType<typeof processImage>>;
  beforeAll(async () => {
    result = await processImage(await photoWithGps());
  });

  it("strips all metadata, including GPS, from every variant", async () => {
    expect(result.variants.length).toBe(MEDIA_WIDTHS.length * 2);
    for (const v of result.variants) {
      const m = await sharp(v.data).metadata();
      expect(m.exif, `${v.width}.${v.format} exif`).toBeUndefined();
      expect(m.xmp).toBeUndefined();
      expect(m.iptc).toBeUndefined();
      expect(m.icc).toBeUndefined();
      expect(m.orientation).toBeUndefined();
      // Belt and braces: no EXIF or XMP container marker anywhere in the bytes.
      const text = v.data.toString("latin1");
      expect(text).not.toContain("Exif");
      expect(text).not.toContain("EXIF");
      expect(text).not.toContain("XMP");
      expect(text).not.toContain("TestCam");
    }
  });

  it("applies the orientation to the pixels and reports the oriented size", async () => {
    expect(result.width).toBe(800);
    expect(result.height).toBe(1200);
    const big = result.variants.find((v) => v.width === 640 && v.format === "webp")!;
    const m = await sharp(big.data).metadata();
    expect(m.width).toBe(640);
    expect(m.height).toBe(960);
  });

  it("produces AVIF and WebP at every width and never upscales", async () => {
    for (const w of MEDIA_WIDTHS) {
      for (const format of ["avif", "webp"] as const) {
        const v = result.variants.find((x) => x.width === w && x.format === format);
        expect(v, `${w} ${format}`).toBeDefined();
        const m = await sharp(v!.data).metadata();
        expect(m.format).toBe(format === "avif" ? "heif" : "webp");
        expect(m.width).toBe(Math.min(w, 800));
        expect(v!.actualWidth).toBe(m.width);
      }
    }
  });

  it("reports a dominant colour close to the image colour", () => {
    expect(result.dominantColor).toMatch(/^#[0-9a-f]{6}$/);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(result.dominantColor.slice(i, i + 2), 16)) as [number, number, number];
    expect(Math.abs(r - 0xc8)).toBeLessThan(24);
    expect(Math.abs(g - 0x38)).toBeLessThan(24);
    expect(Math.abs(b - 0x38)).toBeLessThan(24);
  });

  it("accepts a PNG with transparency", async () => {
    const png = await sharp({ create: { width: 100, height: 100, channels: 4, background: { r: 0, g: 0, b: 255, alpha: 0.5 } } }).png().toBuffer();
    const out = await processImage(png);
    expect(out.width).toBe(100);
    expect(out.variants.length).toBe(MEDIA_WIDTHS.length * 2);
  });
});

describe("processImage rejects", () => {
  const code = async (input: Buffer) => {
    try {
      await processImage(input);
    } catch (e) {
      return e instanceof ImageRejected ? e.code : `other:${String(e)}`;
    }
    return "accepted";
  };

  it("text that is not an image", async () => {
    expect(await code(Buffer.from("hello, this is not an image"))).toBe("not_an_image");
  });

  it("an empty buffer", async () => {
    expect(await code(Buffer.alloc(0))).toBe("not_an_image");
  });

  it("a truncated image", async () => {
    const whole = await photoWithGps(400, 300);
    expect(await code(whole.subarray(0, 200))).toBe("not_an_image");
  });

  it("SVG, which could reference other resources", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100"/></svg>');
    expect(await code(svg)).toMatch(/not_an_image|unsupported_format/);
  });

  it("an image over the pixel limit", async () => {
    // A solid-colour PNG compresses to a few KB, so size alone would not stop it.
    const huge = await sharp({ create: { width: 9000, height: 6000, channels: 3, background: "#fff" } }).png({ compressionLevel: 9 }).toBuffer();
    expect(await code(huge)).toBe("too_many_pixels");
  }, 30_000);

  it("a tiny image", async () => {
    const tiny = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } }).png().toBuffer();
    expect(await code(tiny)).toBe("too_small");
  });
});
