import { cx } from "@/components/ui/cx";

/*
 * The editorial relief-print illustrations in public/print/illustrations (see the README there). Ink on
 * transparency, so they stand on paper or blush only, never on an ink band. Never mirrored (two show hands). Each
 * is labelled: alt text beginning "איור:" and a visible caption "איור" beneath, because a drawn tray or candlestick
 * could otherwise be read as a photograph of a product. At most one per page head.
 */

const art = {
  tray: { widths: [720, 1200], height: (w: number) => Math.round((w * 924) / 1200), alt: "איור: מגש עגול ביציקת שרף בדוגמת שיש" },
  candlesticks: { widths: [560, 900], height: (w: number) => Math.round((w * 808) / 900), alt: "איור: זוג פמוטים עם נרות דולקים על מגש עגול, ולצדם רימון" },
  worktable: { widths: [720, 1200], height: (w: number) => Math.round((w * 926) / 1200), alt: "איור: שולחן העבודה בסטודיו: צנצנות פיגמנט, כוס ערבוב, מטלית ומגש עגול" },
} as const;

export type IllustrationName = keyof typeof art;

export type IllustrationProps = {
  name: IllustrationName;
  /** `sizes` for the srcset: how wide the picture is shown. */
  sizes: string;
  /** The largest image above the fold: load eagerly with high priority. Otherwise lazy. */
  preload?: boolean;
  /** Width utility for the figure. */
  className?: string;
};

export function Illustration({ name, sizes, preload, className }: IllustrationProps) {
  const a = art[name];
  const [small, large] = a.widths;
  const src = (w: number) => `/print/illustrations/${name}-${w}.webp`;
  return (
    <figure className={cx("m-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized ink-on-transparency files; re-encoding would only add weight */}
      <img
        src={src(small)}
        srcSet={`${src(small)} ${small}w, ${src(large)} ${large}w`}
        sizes={sizes}
        alt={a.alt}
        width={small}
        height={a.height(small)}
        loading={preload ? "eager" : "lazy"}
        fetchPriority={preload ? "high" : undefined}
        decoding="async"
        className="block h-auto w-full"
      />
      <figcaption className="mt-2 text-micro text-fg-2">איור</figcaption>
    </figure>
  );
}
