"use client";

/**
 * Product photos. The browser uploads the original to the private uploads bucket (the Firebase default bucket)
 *
 *   uploads/products/{productId}/{imageId}.{ext}
 *
 * then asks the server to process it (`POST /api/admin/images`, see src/features/media/staff.ts). The pipeline
 * strips EXIF, publishes AVIF/WebP variants to the public media bucket and answers with the media path
 * (`products/{productId}/{imageId}`) and the real width, height and dominant colour; that is what the product
 * stores (src/features/media/README.md, "Stored value"). If processing fails the image keeps its upload path,
 * which marks it as not processed: the admin shows it with a retry, and the public site never renders it.
 */
import { getBlob, ref as storageRef, uploadBytesResumable } from "firebase/storage";
import { getClientStorage } from "@/core/firebase/client";
import { isUnprocessedImagePath } from "@/features/media/product-image";
import { mediaSrc } from "@/features/media/url";
import { newId } from "../logic/token";

export const MAX_PHOTOS = 8;
export const MAX_BYTES = 15 * 1024 * 1024; // storage.rules

const extByType: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/avif": "avif",
  "image/gif": "gif",
};

export function productPhotoPath(productId: string, imageId: string, contentType: string): string {
  return `uploads/products/${productId}/${imageId}.${extByType[contentType] ?? "jpg"}`;
}

/** Pixel size as the browser shows it (EXIF rotation applied). */
export function readImageSize(file: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve({ width: img.naturalWidth, height: img.naturalHeight });
      else reject(new Error("size"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode"));
    };
    img.src = url;
  });
}

export type UploadHandle = { path: string; promise: Promise<void>; cancel: () => void };

export function uploadProductPhoto(productId: string, file: File, onProgress: (fraction: number) => void): UploadHandle {
  const contentType = file.type || "image/jpeg";
  const path = productPhotoPath(productId, newId(), contentType);
  const task = uploadBytesResumable(storageRef(getClientStorage(), path), file, { contentType });
  const promise = new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (s) => onProgress(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0),
      reject,
      () => resolve(),
    );
  });
  return { path, promise, cancel: () => task.cancel() };
}

/** What the pipeline answers, and what a processed product image stores. */
export type ProcessedPhoto = { path: string; width: number; height: number; dominantColor?: string };

export class PhotoProcessingError extends Error {
  /** `code` is the pipeline's reason on a 422, e.g. "unsupported_format" (src/features/media/handler.ts). */
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`process ${status}`);
  }
}

export const isProcessedPhoto = (path: string) => !isUnprocessedImagePath(path);

/** Runs the image pipeline for one upload. Throws `PhotoProcessingError` (or a network error) on failure. */
export async function processProductPhoto(uploadPath: string): Promise<ProcessedPhoto> {
  const res = await fetch("/api/admin/images", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ path: uploadPath }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { code?: unknown } | null;
    throw new PhotoProcessingError(res.status, typeof body?.code === "string" ? body.code : undefined);
  }
  const body = (await res.json()) as Partial<ProcessedPhoto>;
  if (typeof body.path !== "string" || !body.width || !body.height) throw new PhotoProcessingError(502);
  return { path: body.path, width: body.width, height: body.height, ...(body.dominantColor ? { dominantColor: body.dominantColor } : {}) };
}

/** A URL for showing a stored photo in the admin: the public variant once processed, else the private upload. */
export async function photoObjectUrl(path: string): Promise<string> {
  if (path.startsWith("/") || path.startsWith("http")) return path;
  if (isProcessedPhoto(path)) return mediaSrc(path);
  const blob = await getBlob(storageRef(getClientStorage(), path));
  return URL.createObjectURL(blob);
}
