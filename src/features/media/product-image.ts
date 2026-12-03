/**
 * The one place that turns a stored product image into what the public site renders (README.md, "Stored value").
 * Safe to import from server and client code.
 *
 *   /graphics/...            static placeholder served by the site (seeded sample products): one URL, no srcset
 *   https://...              an absolute URL, used as it is
 *   products/<id>/<unique>   processed by the pipeline: AVIF and WebP variants in the public media bucket
 *   uploads/...              not processed yet (the pipeline failed or has not run): never shown publicly
 */
import { UPLOADS_PREFIX } from "./paths";
import { isStaticAsset, mediaUrl, srcSet, type MediaConfig } from "./url";

export type ProductImageRef = { path: string; width?: number };

export type ProductImageSources =
  | { kind: "static"; src: string }
  | { kind: "media"; src: string; webpSrcSet: string; avifSrcSet: string };

/** True for an upload the pipeline has not turned into public variants yet. */
export function isUnprocessedImagePath(path: string): boolean {
  return path.startsWith(UPLOADS_PREFIX);
}

function isDirect(path: string): boolean {
  return isStaticAsset(path) || /^https?:\/\//.test(path);
}

/** `src` plus, for processed images, the two `srcset`s. `null` for an unprocessed upload. */
export function productImageSources(image: ProductImageRef, config?: MediaConfig): ProductImageSources | null {
  const { path } = image;
  if (!path || isUnprocessedImagePath(path)) return null;
  if (isDirect(path)) return { kind: "static", src: path };
  const options = { maxWidth: image.width, ...(config ? { config } : {}) };
  return {
    kind: "media",
    // 960 px WebP, or the largest variant that is not upscaled when the original is smaller.
    src: mediaUrl(path, image.width ? Math.min(960, image.width) : 960, "webp", config),
    webpSrcSet: srcSet(path, "webp", options)!,
    avifSrcSet: srcSet(path, "avif", options)!,
  };
}

/**
 * A single URL for places that take one (Open Graph, JSON-LD): the placeholder itself, or a WebP variant of
 * about `width` pixels. `undefined` for an unprocessed upload.
 */
export function productImageSrc(path: string, width = 1440, config?: MediaConfig): string | undefined {
  if (!path || isUnprocessedImagePath(path)) return undefined;
  if (isDirect(path)) return path;
  return mediaUrl(path, width, "webp", config);
}

/** The images of a product that may be shown publicly, in their order. */
export function publicImages<T extends { path: string }>(images: readonly T[]): T[] {
  return images.filter((i) => !isUnprocessedImagePath(i.path));
}
