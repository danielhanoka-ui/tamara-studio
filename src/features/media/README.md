# Image pipeline (T008)

An admin upload lands in the private uploads bucket; the admin then calls `POST /api/admin/images` (staff: session
cookie, role and Origin checked, paths under `uploads/products/` only, `staff.ts`) with `{ "path": "uploads/<name>.<ext>" }`.
`POST /api/tasks/image` runs the same processing for Cloud Tasks (OIDC, or the dev secret against the emulators). Both
re-encode the image and write public variants to the media bucket.

## Stored value (decision)

`ProductImage.path` holds **one** of:

| value | meaning | public rendering |
|---|---|---|
| `products/<productId>/<unique>` | processed: the `path` the pipeline returned | AVIF + WebP `srcset` from the media bucket |
| `/graphics/...` | static placeholder (seeded sample products) | the file itself, through next/image |
| `uploads/products/<productId>/<unique>.<ext>` | uploaded but **not processed** (the pipeline failed) | never shown |

After each upload the admin calls the staff route and replaces the image's `path`, `width`, `height` with the reply and
adds `dominantColor`, so width and height are the pipeline's (orientation applied), not the browser's. If processing
fails, the image keeps its upload path: the admin marks it "not prepared for the site" with a retry, and a product with
such an image can be saved as a draft but not published. The public catalog drops such images (`publicImages`), and
every public rendering goes through `productImageSources` / `ProductPhoto` (`product-image.ts`, `ProductPhoto.tsx`):
placeholders through next/image, processed photos as a plain `<picture>` with explicit `srcset`s (the variants are
already optimised, so they never go through the Next.js image optimiser and need no `remotePatterns`).

## Buckets (decision)

- **Uploads**: the project's Firebase **default bucket** (`<project>.firebasestorage.app`), under `uploads/`. It is the
  bucket the admin's client SDK writes to (`NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`), the one `storage.rules` is deployed to
  by a plain `firebase deploy --only storage`, and the one the pipeline reads from (`bucketNames()` in `storage.ts`).
  Private: `infra/setup.sh` turns on public access prevention and a 30-day lifecycle for `uploads/`.
- **Media**: a separate bucket `<project>-media` (`MEDIA_BUCKET`), public through IAM, written only by the server.
  Firebase rules are not deployed to it; in the emulator, `storage.rules` lets anyone read a `*-media` bucket so the
  variants load the way they do in production.

## Naming scheme

```
upload   uploads/products/<productId>/<unique>.jpg        (private default bucket, deleted after 30 days)
path     products/<productId>/<unique>                    (what the product stores)
variant  <path>-<width>.<format>                          (public media bucket)
         widths  320, 640, 960, 1440, 2048
         formats avif, webp
```

`path` is the upload name without `uploads/` and without the file extension. All ten files always exist, so a
`srcset` can be built from `path` alone (`src/features/media/url.ts`). Widths larger than the original are not
upscaled: the file stored under that width is the original's size (`srcSet(path, format, { maxWidth })` leaves
those entries out when the stored width is known).

For the admin area:

- Upload with a **unique file name** (a UUID). Variants are cached for a year (`immutable`); re-uploading
  different pixels under the same name would keep serving the old ones.
- Allowed upload names: letters, digits, `.`, `_`, `-`, with `/` between segments, under `uploads/`.
- The task replies `{ path, width, height, dominantColor, variants }`. Store `path`, `width`, `height` (and
  `dominantColor`) on the product image. `alt` is the owner's text.
- 4xx replies are permanent (400 bad path, 404 no such upload, 422 not a usable image with a `code`); 5xx is retried.

## Helpers (`src/features/media/url.ts`)

```ts
mediaUrl(path, width, format, config?)   // one variant; width snaps up to 320/640/960/1440/2048
srcSet(path, format = "webp", { maxWidth? }) // "url 320w, url 640w, ..." ; undefined for a static asset
mediaSrc(path)                           // fallback src: the 960 px WebP
imageSources(path, { maxWidth? })        // { src, avifSrcSet, webpSrcSet } for <picture>
```

A `path` that starts with `/` (the SVG placeholders under `/graphics/`) is a static asset: `mediaUrl` and `mediaSrc`
return it unchanged and `srcSet` returns `undefined`, so one component handles both.

Base URL: `NEXT_PUBLIC_MEDIA_BASE_URL` (public bucket origin). Without it the helpers use the Storage emulator URL form
when `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` is set, otherwise the production bucket.

## Privacy

Every output is encoded from decoded pixels without metadata: EXIF (including GPS), XMP, IPTC and the ICC profile are
dropped, and orientation is applied to the pixels. `process.test.ts` checks this against a fixture that carries GPS.
SVG and non-images are refused; limits are in `process.ts` (`LIMITS`).

## Tests

`pnpm test` runs the unit tests. `pnpm test:media` runs `emulator.test.ts` against the Storage emulator.
