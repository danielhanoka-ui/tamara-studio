import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { ImageTaskError, runImageTask, type MediaStorage } from "./task";
import { MEDIA_WIDTHS } from "./url";

function memoryStorage(uploads: Record<string, Buffer>) {
  const media = new Map<string, { data: Buffer; contentType: string; cacheControl: string }>();
  const storage: MediaStorage = {
    async uploadSize(name) {
      return uploads[name]?.length ?? null;
    },
    async readUpload(name) {
      return uploads[name]!;
    },
    async writeMedia(name, data, contentType, cacheControl) {
      media.set(name, { data, contentType, cacheControl });
    },
  };
  return { storage, media };
}

const photo = () => sharp({ create: { width: 700, height: 500, channels: 3, background: "#3f7cac" } }).jpeg().toBuffer();

describe("runImageTask", () => {
  it("writes every variant under the deterministic names and returns the metadata", async () => {
    const { storage, media } = memoryStorage({ "uploads/products/abc/9f2c.jpg": await photo() });
    const r = await runImageTask("uploads/products/abc/9f2c.jpg", storage);
    expect(r).toMatchObject({ path: "products/abc/9f2c", width: 700, height: 500, variants: 10 });
    expect(r.dominantColor).toMatch(/^#[0-9a-f]{6}$/);
    for (const w of MEDIA_WIDTHS) {
      for (const f of ["avif", "webp"]) expect(media.has(`products/abc/9f2c-${w}.${f}`)).toBe(true);
    }
    const one = media.get("products/abc/9f2c-640.webp")!;
    expect(one.contentType).toBe("image/webp");
    expect(one.cacheControl).toContain("immutable");
  });

  it("is idempotent: running twice leaves the same objects", async () => {
    const { storage, media } = memoryStorage({ "uploads/a.png": await photo() });
    await runImageTask("uploads/a.png", storage);
    const names = [...media.keys()].sort();
    await runImageTask("uploads/a.png", storage);
    expect([...media.keys()].sort()).toEqual(names);
  });

  it("classifies failures", async () => {
    const { storage } = memoryStorage({ "uploads/text.jpg": Buffer.from("not an image") });
    const kind = async (p: unknown) => {
      try {
        await runImageTask(p, storage);
      } catch (e) {
        return e instanceof ImageTaskError ? e.failure : e;
      }
    };
    expect(await kind("elsewhere/a.jpg")).toEqual({ kind: "bad_request" });
    expect(await kind("uploads/../a.jpg")).toEqual({ kind: "bad_request" });
    expect(await kind(42)).toEqual({ kind: "bad_request" });
    expect(await kind("uploads/missing.jpg")).toEqual({ kind: "not_found" });
    expect(await kind("uploads/text.jpg")).toEqual({ kind: "rejected", code: "not_an_image" });
  });
});
