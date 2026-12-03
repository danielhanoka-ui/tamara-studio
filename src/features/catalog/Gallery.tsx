import { Plate } from "@/components/ui/Plate";

/** A stored product image; `Plate` (through `ProductPhoto`) turns it into the right `src`/`srcset`. */
export type GalleryImage = { path: string; alt: string; width: number; height: number; dominantColor?: string };

/**
 * Product pictures as plates, tipped into the page: the first one large, leaning towards the start; any further
 * ones smaller beneath it, leaning the other way in turn. Never full-bleed, never under text, nothing moves, so
 * it needs no JavaScript. Sample placeholders are captioned as samples by the plate itself.
 */
export function Gallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [first, ...more] = images;
  if (!first) return null;
  return (
    <section aria-label={`תמונות: ${name}`} className="flex flex-col gap-10">
      <Plate image={first} aspect="4 / 5" lean="start" preload sizes="(min-width: 60rem) 34rem, 88vw" className="w-[min(84%,34rem)] main:w-[min(100%,34rem)]" />
      {more.length ? (
        <ul className="grid grid-cols-2 items-start gap-x-6 gap-y-8 ps-[8%] stack:grid-cols-3">
          {more.map((img, i) => (
            <li key={img.path + i} className={i % 2 === 1 ? "mt-8" : undefined}>
              <Plate image={img} aspect="4 / 5" lean={i % 2 ? "start" : "end"} sizes="(min-width: 48rem) 12rem, 40vw" />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
