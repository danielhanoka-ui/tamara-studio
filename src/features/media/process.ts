/**
 * Image processing: a pure function from an uploaded buffer to re-encoded variants.
 *
 * Privacy: every output is encoded from decoded pixels without copying any metadata (sharp drops EXIF, XMP, IPTC
 * and the ICC profile unless asked to keep them, and converts to sRGB first). That removes the camera GPS
 * position, which in a home studio would reveal the owner's address. Orientation is applied to the pixels.
 */
import sharp, { type Metadata, type OutputInfo } from "sharp";
import { MEDIA_FORMATS, MEDIA_WIDTHS, type MediaFormat } from "./url";

export const LIMITS = {
  /** Largest accepted upload, in bytes. Storage rules allow 15 MB; this is the second line of defence. */
  maxBytes: 20 * 1024 * 1024,
  /** Largest accepted image, in pixels (about 48 megapixels: 8000 x 6000). */
  maxPixels: 48_000_000,
  maxSide: 12_000,
  minSide: 16,
} as const;

/** Formats a phone, camera or editor produces. SVG and PDF are refused on purpose. */
const ACCEPTED = new Set(["jpeg", "png", "webp", "heif", "avif", "tiff", "gif"]);

export type RejectionCode = "too_large" | "not_an_image" | "unsupported_format" | "too_many_pixels" | "too_small";

export class ImageRejected extends Error {
  constructor(
    readonly code: RejectionCode,
    message: string,
  ) {
    super(message);
    this.name = "ImageRejected";
  }
}

export type Variant = {
  /** The published width this file is stored under. */
  width: number;
  /** Actual pixel width of the file. Smaller than `width` when the original is narrower (never upscaled). */
  actualWidth: number;
  format: MediaFormat;
  contentType: string;
  data: Buffer;
};

export type ProcessedImage = {
  /** Width and height of the original after auto-orientation. */
  width: number;
  height: number;
  /** `#rrggbb`. */
  dominantColor: string;
  /** One entry per published width and format (10 in all). */
  variants: Variant[];
};

const CONTENT_TYPES: Record<MediaFormat, string> = { avif: "image/avif", webp: "image/webp" };

function hex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
}

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  if (input.length === 0 || input.length > LIMITS.maxBytes) {
    throw new ImageRejected(input.length === 0 ? "not_an_image" : "too_large", "upload size is outside the accepted range");
  }

  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: LIMITS.maxPixels, failOn: "error" }).metadata();
  } catch (e) {
    if (e instanceof Error && /pixel limit/i.test(e.message)) throw new ImageRejected("too_many_pixels", "image has too many pixels");
    throw new ImageRejected("not_an_image", "not a decodable image");
  }
  if (!meta.format || !ACCEPTED.has(meta.format)) {
    throw new ImageRejected(meta.format ? "unsupported_format" : "not_an_image", "unsupported image format");
  }
  if (!meta.width || !meta.height) throw new ImageRejected("not_an_image", "image has no dimensions");

  // EXIF orientations 5 to 8 are rotated by a quarter turn, which swaps the sides.
  const swapped = (meta.orientation ?? 1) >= 5;
  const width = swapped ? meta.height : meta.width;
  const height = swapped ? meta.width : meta.height;
  if (width * height > LIMITS.maxPixels || width > LIMITS.maxSide || height > LIMITS.maxSide) {
    throw new ImageRejected("too_many_pixels", "image is too large");
  }
  if (width < LIMITS.minSide || height < LIMITS.minSide) throw new ImageRejected("too_small", "image is too small");

  // Decode once into an sRGB bitmap no wider than the largest variant; every variant is cut from it.
  const largest = MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1]!;
  let base: { data: Buffer; info: OutputInfo };
  try {
    base = await sharp(input, { limitInputPixels: LIMITS.maxPixels, failOn: "error" })
      .rotate()
      .resize({ width: largest, withoutEnlargement: true })
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ImageRejected("not_an_image", "not a decodable image");
  }
  const raw = { raw: { width: base.info.width, height: base.info.height, channels: base.info.channels } };

  const variants: Variant[] = [];
  const cache = new Map<string, Buffer>();
  for (const w of MEDIA_WIDTHS) {
    const target = Math.min(w, base.info.width);
    for (const format of MEDIA_FORMATS) {
      // Widths above the original share one encoding at the original's size.
      const key = `${target}.${format}`;
      let data = cache.get(key);
      if (!data) {
        const pipeline = sharp(base.data, raw).resize({ width: target, withoutEnlargement: true });
        data = await (format === "avif" ? pipeline.avif({ quality: 50, effort: 4 }) : pipeline.webp({ quality: 78, effort: 4 })).toBuffer();
        cache.set(key, data);
      }
      variants.push({ width: w, actualWidth: target, format, contentType: CONTENT_TYPES[format], data });
    }
  }

  const { dominant } = await sharp(base.data, raw).resize({ width: 64, withoutEnlargement: true }).stats();
  return { width, height, dominantColor: `#${hex(dominant.r)}${hex(dominant.g)}${hex(dominant.b)}`, variants };
}
