import Image from "next/image";
import { productImageSources } from "./product-image";

export type ProductPhotoProps = {
  image: { path: string; alt: string; width?: number; height?: number; dominantColor?: string };
  /** `sizes` for the srcset: how wide the photo is shown. */
  sizes: string;
  /** Fill the (positioned) parent, like next/image `fill`. Otherwise `width` and `height` are the box size. */
  fill?: boolean;
  width?: number;
  height?: number;
  /** Above the fold: load eagerly with high priority. */
  preload?: boolean;
  className?: string;
};

/**
 * Every public product photo goes through this component (and `productImageSources`).
 *
 * Placeholders (`/graphics/...`) render through next/image as before. Processed photos are already resized and
 * encoded by the pipeline, so they skip the Next.js image optimiser: a plain `<picture>` with the AVIF and WebP
 * variant `srcset`s straight from the media bucket. An unprocessed upload renders nothing.
 */
export function ProductPhoto({ image, sizes, fill, width, height, preload, className }: ProductPhotoProps) {
  const sources = productImageSources(image);
  if (!sources) return null;

  if (sources.kind === "static") {
    return fill ? (
      <Image src={sources.src} alt={image.alt} fill sizes={sizes} preload={preload} className={className} />
    ) : (
      <Image src={sources.src} alt={image.alt} width={width ?? image.width ?? 800} height={height ?? image.height ?? 1000} sizes={sizes} preload={preload} className={className} />
    );
  }

  const box = fill ? { className: ["absolute inset-0 size-full", className].filter(Boolean).join(" ") } : { width: width ?? image.width, height: height ?? image.height, className };
  return (
    // `contents`: the <picture> adds no box, so `fill` positions the <img> against the caller's container.
    <picture className="contents">
      <source type="image/avif" srcSet={sources.avifSrcSet} sizes={sizes} />
      {/* Pre-built variants: the Next.js optimiser would only re-encode them. */}
      <img
        src={sources.src}
        srcSet={sources.webpSrcSet}
        sizes={sizes}
        alt={image.alt}
        loading={preload ? "eager" : "lazy"}
        fetchPriority={preload ? "high" : undefined}
        decoding="async"
        // The dominant colour from the pipeline, as a placeholder while the photo loads. Data, not a design token.
        style={image.dominantColor ? { backgroundColor: image.dominantColor } : undefined}
        {...box}
      />
    </picture>
  );
}
