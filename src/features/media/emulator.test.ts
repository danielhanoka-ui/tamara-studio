/**
 * Runs the image task against the Storage emulator. Excluded from `pnpm test` (see vitest.config.ts); executed by
 * `pnpm test:media`, which starts the emulators and sets MEDIA_TEST.
 */
import { getStorage } from "firebase-admin/storage";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { adminApp } from "@/core/firebase/admin";
import { DEV_TASK_SECRET, DEV_TASK_SECRET_HEADER } from "@/core/tasks/auth";
import { handleImageTask } from "./handler";
import { bucketNames } from "./storage";
import { MEDIA_WIDTHS } from "./url";

const call = (body: unknown, headers: Record<string, string> = { [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET }) =>
  handleImageTask(new Request("http://localhost/api/tasks/image", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));

let uploads: ReturnType<ReturnType<typeof getStorage>["bucket"]>;
let media: typeof uploads;

beforeAll(() => {
  expect(process.env.FIREBASE_STORAGE_EMULATOR_HOST, "run through `pnpm test:media`").toBeTruthy();
  const names = bucketNames();
  uploads = getStorage(adminApp()).bucket(names.uploads);
  media = getStorage(adminApp()).bucket(names.media);
});

describe("POST /api/tasks/image against the Storage emulator", () => {
  it("turns an upload with GPS EXIF into clean public variants", async () => {
    const original = await sharp({ create: { width: 1000, height: 600, channels: 3, background: "#8da487" } })
      .jpeg()
      .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "32/1 26/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "34/1 54/1 0/1" } })
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    const name = `uploads/products/emu-${Date.now()}/photo.jpg`;
    await uploads.file(name).save(original, { resumable: false, contentType: "image/jpeg" });

    const res = await call({ path: name });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ width: 1000, height: 600, variants: MEDIA_WIDTHS.length * 2 });
    expect(body.path).toBe(name.replace(/^uploads\//, "").replace(/\.jpg$/, ""));

    for (const w of MEDIA_WIDTHS) {
      for (const format of ["avif", "webp"] as const) {
        const file = media.file(`${body.path}-${w}.${format}`);
        const [exists] = await file.exists();
        expect(exists, `${w}.${format}`).toBe(true);
        const [meta] = await file.getMetadata();
        expect(meta.cacheControl).toContain("max-age=31536000");
        const [data] = await file.download();
        const m = await sharp(data).metadata();
        expect(m.exif).toBeUndefined();
        expect(m.width).toBe(Math.min(w, 1000));
      }
    }
  });

  it("answers 422 for a file that is not an image and 404 for a missing one", async () => {
    const name = `uploads/products/emu-${Date.now()}/notes.jpg`;
    await uploads.file(name).save(Buffer.from("plain text"), { resumable: false, contentType: "image/jpeg" });
    expect((await call({ path: name })).status).toBe(422);
    expect((await call({ path: "uploads/products/none/missing.jpg" })).status).toBe(404);
  });

  it("answers 400 for a path outside uploads/ and 401 without credentials", async () => {
    expect((await call({ path: "media/x.jpg" })).status).toBe(400);
    expect((await call({ nope: true })).status).toBe(400);
    expect((await call({ path: "uploads/a.jpg" }, {})).status).toBe(401);
  });
});
