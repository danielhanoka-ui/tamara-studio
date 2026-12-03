/**
 * The image task: uploads/<name> in the private bucket in, public variants in the media bucket out.
 * Storage access sits behind a small interface so the flow can be tested without a bucket.
 */
import { InvalidUploadPath, mediaPathFromUpload } from "./paths";
import { ImageRejected, LIMITS, processImage, type RejectionCode } from "./process";
import { variantObjectName, type MediaFormat } from "./url";

export interface MediaStorage {
  /** Size in bytes of an upload, or null when it does not exist. */
  uploadSize(name: string): Promise<number | null>;
  readUpload(name: string): Promise<Buffer>;
  writeMedia(name: string, data: Buffer, contentType: string, cacheControl: string): Promise<void>;
}

export type ImageTaskResult = {
  /** Store this on the product image. Variants are `<path>-<width>.<format>`. */
  path: string;
  width: number;
  height: number;
  dominantColor: string;
  variants: number;
};

export type ImageTaskFailure =
  | { kind: "bad_request" }
  | { kind: "not_found" }
  | { kind: "rejected"; code: RejectionCode };

export class ImageTaskError extends Error {
  constructor(readonly failure: ImageTaskFailure) {
    super(failure.kind);
  }
}

/** Variants never change for a given path (uploads use unique names), so browsers and the CDN may keep them. */
export const MEDIA_CACHE_CONTROL = "public, max-age=31536000, immutable";

export async function runImageTask(uploadPath: unknown, storage: MediaStorage): Promise<ImageTaskResult> {
  let path: string;
  try {
    path = mediaPathFromUpload(String(uploadPath));
  } catch (e) {
    if (e instanceof InvalidUploadPath) throw new ImageTaskError({ kind: "bad_request" });
    throw e;
  }
  const objectName = String(uploadPath);

  const size = await storage.uploadSize(objectName);
  if (size === null) throw new ImageTaskError({ kind: "not_found" });
  if (size > LIMITS.maxBytes) throw new ImageTaskError({ kind: "rejected", code: "too_large" });

  let processed;
  try {
    processed = await processImage(await storage.readUpload(objectName));
  } catch (e) {
    if (e instanceof ImageRejected) throw new ImageTaskError({ kind: "rejected", code: e.code });
    throw e;
  }

  // Sequential: keeps memory flat on a small instance, and a retry rewrites the same names.
  for (const v of processed.variants) {
    await storage.writeMedia(variantObjectName(path, v.width, v.format as MediaFormat), v.data, v.contentType, MEDIA_CACHE_CONTROL);
  }

  return { path, width: processed.width, height: processed.height, dominantColor: processed.dominantColor, variants: processed.variants.length };
}
