import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { handleStaffImage } from "./staff";
import type { MediaStorage } from "./task";

const ORIGIN = "https://tamara.example.test";
const UPLOAD = "uploads/products/abc/9f2c.jpg";

function memoryStorage(uploads: Record<string, Buffer>) {
  const written: string[] = [];
  const storage: MediaStorage = {
    async uploadSize(name) {
      return uploads[name]?.length ?? null;
    },
    async readUpload(name) {
      return uploads[name]!;
    },
    async writeMedia(name) {
      written.push(name);
    },
  };
  return { storage, written };
}

const call = (body: unknown, opts: { origin?: string | null; role?: "owner" | "support" | null; uploads?: Record<string, Buffer> } = {}) => {
  const { storage, written } = memoryStorage(opts.uploads ?? {});
  const origin = opts.origin === undefined ? ORIGIN : opts.origin;
  const role = opts.role === undefined ? "owner" : opts.role;
  const request = new Request("http://localhost/api/admin/images", {
    method: "POST",
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
    body: JSON.stringify(body),
  });
  const res = handleStaffImage(request, { getUser: async () => (role ? { role } : null), storage: () => storage, origins: [ORIGIN] });
  return { res, written };
};

describe("POST /api/admin/images (staff)", () => {
  it("processes a product upload for a signed-in owner or support user and returns what the product stores", async () => {
    const photo = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#8da487" } }).jpeg().toBuffer();
    for (const role of ["owner", "support"] as const) {
      const { res, written } = call({ path: UPLOAD }, { role, uploads: { [UPLOAD]: photo } });
      const r = await res;
      expect(r.status).toBe(200);
      expect(r.headers.get("cache-control")).toBe("no-store");
      expect(await r.json()).toMatchObject({ path: "products/abc/9f2c", width: 800, height: 1000, dominantColor: expect.stringMatching(/^#[0-9a-f]{6}$/) });
      expect(written).toContain("products/abc/9f2c-640.webp");
    }
  });

  it("refuses another origin, a missing Origin and a missing session before reading anything", async () => {
    expect((await call({ path: UPLOAD }, { origin: "https://evil.example" }).res).status).toBe(403);
    expect((await call({ path: UPLOAD }, { origin: null }).res).status).toBe(403);
    expect((await call({ path: UPLOAD }, { role: null }).res).status).toBe(401);
  });

  it("only accepts paths under uploads/products/, and maps the task's failures", async () => {
    expect((await call({ path: "uploads/other/a.jpg" }).res).status).toBe(400);
    expect((await call({ path: "uploads/products/../x.jpg" }).res).status).toBe(400);
    expect((await call({ nope: 1 }).res).status).toBe(400);
    expect((await call({ path: "uploads/products/abc/missing.jpg" }).res).status).toBe(404);
    const bad = await call({ path: UPLOAD }, { uploads: { [UPLOAD]: Buffer.from("not an image") } }).res;
    expect(bad.status).toBe(422);
  });
});
