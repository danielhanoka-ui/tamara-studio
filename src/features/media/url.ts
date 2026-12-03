/**
 * Public image URLs. Safe to import from server and client code (no Node APIs).
 *
 * A processed image is identified by its `path` (see README.md): the file for a given width and format is
 * `<path>-<width>.<format>` in the public media bucket, so nothing but `path` is needed to build a `srcset`.
 * A `path` that starts with "/" is a static asset served by the site itself (the SVG placeholders under
 * /graphics/); it is returned as it is and has no variants.
 */

export const MEDIA_WIDTHS = [320, 640, 960, 1440, 2048] as const;
export type MediaWidth = (typeof MEDIA_WIDTHS)[number];

export const MEDIA_FORMATS = ["avif", "webp"] as const;
export type MediaFormat = (typeof MEDIA_FORMATS)[number];

/** How a media path turns into a URL. Defaults come from the environment; tests pass their own. */
export type MediaConfig = {
  /** Public base URL of the media bucket, without trailing slash. */
  baseUrl?: string;
  /** Storage emulator "host:port" (development only). Used when `baseUrl` is not set. */
  emulatorHost?: string;
  /** Media bucket name, needed for the emulator URL form. */
  bucket?: string;
};

const PRODUCTION_FALLBACK = "https://storage.googleapis.com/tamara-design-media";

export function defaultMediaConfig(): MediaConfig {
  return {
    // Static references, so Next.js can inline them into the browser bundle.
    baseUrl: process.env.NEXT_PUBLIC_MEDIA_BASE_URL || undefined,
    emulatorHost: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST || undefined,
    bucket: process.env.NEXT_PUBLIC_MEDIA_BUCKET || undefined,
  };
}

/** True for a static asset such as `/graphics/sample/product-1.svg`. */
export function isStaticAsset(path: string): boolean {
  return path.startsWith("/");
}

/** The object name of one variant inside the media bucket. */
export function variantObjectName(path: string, width: number, format: MediaFormat): string {
  return `${path}-${width}.${format}`;
}

/** The smallest published width that is at least `width` (or the largest, if `width` is bigger than all). */
export function snapWidth(width: number): MediaWidth {
  return MEDIA_WIDTHS.find((w) => w >= width) ?? MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1]!;
}

function objectUrl(name: string, config: MediaConfig): string {
  if (config.baseUrl) return `${config.baseUrl.replace(/\/+$/, "")}/${name}`;
  if (config.emulatorHost) {
    const bucket = config.bucket ?? "demo-tamara-media";
    return `http://${config.emulatorHost}/v0/b/${bucket}/o/${encodeURIComponent(name)}?alt=media`;
  }
  return `${PRODUCTION_FALLBACK}/${name}`;
}

/**
 * URL of one variant. `width` is snapped up to a published width. For a static asset the path itself is
 * returned, whatever the width and format.
 */
export function mediaUrl(path: string, width: number, format: MediaFormat, config: MediaConfig = defaultMediaConfig()): string {
  if (isStaticAsset(path)) return path;
  return objectUrl(variantObjectName(path, snapWidth(width), format), config);
}

/**
 * Value for `srcset` / `<source srcSet>`: one entry per published width. `maxWidth` (the stored width of the
 * original) leaves out entries larger than the original: those files exist but are not upscaled, so they add
 * nothing. The smallest width is always kept. Returns `undefined` for a static asset, which has a single URL
 * (use `mediaSrc`).
 */
export function srcSet(
  path: string,
  format: MediaFormat = "webp",
  options: { maxWidth?: number; config?: MediaConfig } = {},
): string | undefined {
  if (isStaticAsset(path)) return undefined;
  const config = options.config ?? defaultMediaConfig();
  const widths = MEDIA_WIDTHS.filter((w, i) => i === 0 || options.maxWidth === undefined || w <= options.maxWidth);
  return widths.map((w) => `${objectUrl(variantObjectName(path, w, format), config)} ${w}w`).join(", ");
}

/** Fallback `src` for `<img>`: the 960 px WebP, or the static asset itself. */
export function mediaSrc(path: string, config: MediaConfig = defaultMediaConfig()): string {
  return mediaUrl(path, 960, "webp", config);
}

/** Everything a `<picture>` needs, in one call. */
export function imageSources(path: string, options: { maxWidth?: number; config?: MediaConfig } = {}) {
  return {
    src: mediaSrc(path, options.config),
    avifSrcSet: srcSet(path, "avif", options),
    webpSrcSet: srcSet(path, "webp", options),
  };
}
