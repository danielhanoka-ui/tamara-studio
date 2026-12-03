import { describe, expect, it, vi } from "vitest";
import { handleMediaProxy, validateMediaProxyPath, type MediaProxyReader } from "./proxy";

describe("validateMediaProxyPath", () => {
  it("accepts valid variant paths for all allowed widths and formats", () => {
    for (const width of [320, 640, 960, 1440, 2048]) {
      for (const ext of ["avif", "webp"] as const) {
        const res = validateMediaProxyPath(["products", "prod_1", `photo-a-${width}.${ext}`]);
        expect(res).toEqual({
          ok: true,
          objectPath: `products/prod_1/photo-a-${width}.${ext}`,
          contentType: ext === "avif" ? "image/avif" : "image/webp",
        });
      }
    }
  });

  it("rejects empty segments, traversal, double slashes, and invalid formats/widths", () => {
    const invalid: string[][] = [
      [],
      [""],
      ["products", "..", "secret-960.webp"],
      ["products", "a..b", "img-960.webp"],
      ["products", "", "img-960.webp"],
      ["products/sub", "img-960.webp"],
      ["products", "img-960.jpg"],
      ["products", "img-960.png"],
      ["products", "img-500.webp"],
      ["-leading-dash-960.webp"],
      ["_leading-underscore-960.webp"],
      ["products", "a".repeat(210) + "-960.webp"],
      ["products", "img with space-960.webp"],
      ["products", "img-960.webp?foo=bar"],
    ];

    for (const segments of invalid) {
      expect(validateMediaProxyPath(segments)).toEqual({ ok: false });
    }
  });
});

describe("handleMediaProxy", () => {
  it("returns 400 with nosniff for invalid paths without reading storage", async () => {
    const read = vi.fn();
    const res = await handleMediaProxy(["..", "etc", "passwd-960.webp"], {
      reader: () => ({ read }),
    });

    expect(res.status).toBe(400);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(read).not.toHaveBeenCalled();
  });

  it("returns 404 when the object does not exist", async () => {
    const reader: MediaProxyReader = {
      read: vi.fn().mockResolvedValue(null),
    };
    const res = await handleMediaProxy(["products", "p1", "hero-960.webp"], {
      reader: () => reader,
    });

    expect(res.status).toBe(404);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(reader.read).toHaveBeenCalledWith("products/p1/hero-960.webp");
  });

  it("returns 200 with exact content-type, immutable cache-control, and bytes for avif and webp", async () => {
    const payload = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
    const reader: MediaProxyReader = {
      read: vi.fn().mockResolvedValue(payload),
    };

    const webpRes = await handleMediaProxy(["products", "p1", "hero-1440.webp"], {
      reader: () => reader,
    });
    expect(webpRes.status).toBe(200);
    expect(webpRes.headers.get("content-type")).toBe("image/webp");
    expect(webpRes.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(webpRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await webpRes.arrayBuffer())).toEqual(payload);

    const avifRes = await handleMediaProxy(["products", "p1", "hero-320.avif"], {
      reader: () => reader,
    });
    expect(avifRes.status).toBe(200);
    expect(avifRes.headers.get("content-type")).toBe("image/avif");
    expect(avifRes.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(avifRes.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("returns 500 when storage throws an unexpected error", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const reader: MediaProxyReader = {
      read: vi.fn().mockRejectedValue(new Error("boom")),
    };

    const res = await handleMediaProxy(["products", "p1", "hero-640.webp"], {
      reader: () => reader,
    });

    expect(res.status).toBe(500);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    errSpy.mockRestore();
  });
});
