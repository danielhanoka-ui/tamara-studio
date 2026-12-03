import "server-only";
import { getStorage } from "firebase-admin/storage";
import { adminApp } from "@/core/firebase/admin";

const MEDIA_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9/_-]{0,200}-(320|640|960|1440|2048)\.(avif|webp)$/;

export type MediaProxyValidation =
  | { ok: true; objectPath: string; contentType: "image/avif" | "image/webp" }
  | { ok: false };

/**
 * Validates the catch-all path segments for `/api/media/[...path]`.
 * Only published processed variants (`<path>-<width>.(avif|webp)`) are allowed; traversal (`..`),
 * empty segments (`//`), control characters, and arbitrary bucket objects are rejected.
 */
export function validateMediaProxyPath(segments: readonly string[]): MediaProxyValidation {
  if (segments.length === 0) return { ok: false };
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("..") || seg.includes("/") || seg.includes("\\")) {
      return { ok: false };
    }
  }
  const objectPath = segments.join("/");
  if (objectPath.includes("..") || objectPath.includes("//")) return { ok: false };

  const match = MEDIA_PATH_RE.exec(objectPath);
  if (!match) return { ok: false };

  const ext = match[2];
  const contentType = ext === "avif" ? "image/avif" : "image/webp";
  return { ok: true, objectPath, contentType };
}

export interface MediaProxyReader {
  /** Returns the raw image bytes, or null when the object does not exist in the media bucket. */
  read(objectPath: string): Promise<Uint8Array | null>;
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return code === 404 || code === "404";
}

/** Reads processed media variants from GCS via Firebase Admin Storage (no public bucket IAM needed). */
export function firebaseMediaProxyReader(
  bucketName: string = process.env.MEDIA_BUCKET || "tamara-design-media",
): MediaProxyReader {
  const bucket = getStorage(adminApp()).bucket(bucketName);
  return {
    async read(objectPath) {
      try {
        const [data] = await bucket.file(objectPath).download();
        return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      } catch (err) {
        if (isNotFoundError(err)) return null;
        throw err;
      }
    },
  };
}

const NO_STORE_HEADERS = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export type MediaProxyDeps = {
  reader?: () => MediaProxyReader;
};

/**
 * Handler for `GET /api/media/[...path]`.
 * Serves immutable processed image variants from the private GCS media bucket with long-lived CDN caching.
 */
export async function handleMediaProxy(
  segments: readonly string[],
  deps: MediaProxyDeps = {},
): Promise<Response> {
  const validated = validateMediaProxyPath(segments);
  if (!validated.ok) {
    return new Response("Bad Request", { status: 400, headers: NO_STORE_HEADERS });
  }

  try {
    const reader = (deps.reader ?? firebaseMediaProxyReader)();
    const bytes = await reader.read(validated.objectPath);
    if (!bytes) {
      return new Response("Not Found", { status: 404, headers: NO_STORE_HEADERS });
    }

    const body = new Uint8Array(bytes);
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": validated.contentType,
        "cache-control": IMMUTABLE_CACHE_CONTROL,
        "x-content-type-options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[media/proxy] failed", err instanceof Error ? err.name : "unknown");
    return new Response("Internal Server Error", { status: 500, headers: NO_STORE_HEADERS });
  }
}
