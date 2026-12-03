import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { ProductPhoto, type ProductPhotoProps } from "@/features/media/ProductPhoto";
import { cx } from "./cx";
import "./ui.css";

export type PlateLean = "start" | "end" | "none";

/** The caption every sample placeholder carries (docs/02 section 2.2). */
export const SAMPLE_CAPTION = "תמונה לדוגמה";

export type PlateProps = {
  /** A stored product image (`ProductImage`). Rendered through `ProductPhoto`, which knows placeholders and variants. */
  image?: ProductPhotoProps["image"];
  /** A ready URL that overrides `image` (the admin preview passes a local object URL). Uses `image.alt` or `alt`. */
  src?: string;
  alt?: string;
  /** Any other picture, for the rare plate that is not a product image. It fills the frame. */
  children?: ReactNode;
  /** Intrinsic size of the picture, written on the img. Defaults to the image's own, or 800×1000. */
  width?: number;
  height?: number;
  /** Crop to this aspect ratio (e.g. "4 / 5"). Defaults to width / height. */
  aspect?: string;
  /** `sizes` for the srcset: how wide the plate is shown. */
  sizes?: string;
  /** Above the fold: load eagerly with high priority. */
  preload?: boolean;
  /**
   * Tilt: "start" leans the top towards the inline start (about 1.5 degrees), "end" towards the inline end (about
   * 1.25 degrees). Mirrored in RTL. Neighbouring plates lean opposite ways. Default "none".
   */
  lean?: PlateLean;
  /** Caption under the plate, micro size, secondary colour. */
  caption?: ReactNode;
  /**
   * A sample placeholder: captioned "תמונה לדוגמה" unless a caption is given. Automatic for images under
   * /graphics/sample/; pass false to suppress (only where the sample is already labelled nearby).
   */
  sample?: boolean;
  /** Extra classes on the picture (e.g. a hover zoom is NOT allowed; use for object-position). */
  imageClassName?: string;
  className?: string;
  style?: CSSProperties;
};

/**
 * The only way a photograph or placeholder appears: a figure with a 1px inner outline (the text colour at 50%), two
 * solid triangular photo corners (top inline-start, bottom inline-end, overhanging 3px), an optional lean, and a
 * caption underneath. On dark and burgundy grounds the corners take the action colour. Never a background image,
 * never under text, never full-bleed. Width comes from the parent (or `className`).
 */
export function Plate({
  image,
  src,
  alt,
  children,
  width,
  height,
  aspect,
  sizes = "(min-width: 60rem) 33vw, 90vw",
  preload,
  lean = "none",
  caption,
  sample,
  imageClassName,
  className,
  style,
}: PlateProps) {
  const w = width ?? image?.width ?? 800;
  const h = height ?? image?.height ?? 1000;
  const picClass = cx("block size-full object-cover", imageClassName);
  let picture: ReactNode = children;
  if (!children && src) {
    picture = <Image src={src} alt={alt ?? image?.alt ?? ""} width={w} height={h} sizes={sizes} preload={preload} unoptimized className={picClass} />;
  } else if (!children && image) {
    picture = <ProductPhoto image={image} width={w} height={h} sizes={sizes} preload={preload} className={picClass} />;
  }
  // Sample placeholders live in /graphics/sample/ and always say so.
  const isSample = sample ?? (!src && !!image?.path.startsWith("/graphics/sample/"));
  const text = caption ?? (isSample ? SAMPLE_CAPTION : undefined);
  return (
    <figure data-lean={lean} className={cx("ui-plate", className)} style={style}>
      <div className="ui-plate-frame bg-paper-deep" style={{ aspectRatio: aspect ?? `${w} / ${h}` }}>
        {picture}
        <span aria-hidden="true" className="ui-plate-corner" data-at="start" />
        <span aria-hidden="true" className="ui-plate-corner" data-at="end" />
      </div>
      {text ? <figcaption className="mt-3 max-w-[26rem] text-micro leading-snug text-fg-2">{text}</figcaption> : null}
    </figure>
  );
}
