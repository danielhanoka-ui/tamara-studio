import { Fragment } from "react";
import { Band } from "@/components/ui/Band";
import { Button } from "@/components/ui/Button";
import { Seal } from "@/components/ui/Ornaments";
import { lines } from "@/core/content";
import type { HomeContent } from "@/core/schemas";
import { bidi } from "@/features/content/PlainText";
import "../site.css";

const ALT = "איור: שתי ידיים יוצקות שרף מכוס אל תבנית עגולה";
const DIR = "/print/illustrations";

/**
 * Home, band 1 (docs/design/00 section 6.2): the headline as the hero statement, the one-line offer and the
 * primary button on paper; the editorial illustration standing on a short burgundy band, with one seal on its
 * open side. The illustration shows hands, so it is never mirrored: its hands run off the sheet's right edge,
 * which therefore meets the right edge of the screen (the inline start of this RTL page). On tall
 * screens the wide version becomes a band above the headline, on a 1.5px ground line. The hero slides under the
 * transparent header, so the paper and its grain run up to the top of the screen. The statement (one line per
 * line Tamara typed) and the offer are edited in the admin ("תוכן האתר").
 */
export function Hero({ content }: { content: Pick<HomeContent, "heroTitle" | "heroOffer"> }) {
  const title = lines(content.heroTitle);
  return (
    <section aria-labelledby="hero-title" className="home-hero -mt-[var(--header-h)]">
      <Band ground="paper" padded={false} className="z-[1] overflow-x-clip pt-[calc(var(--header-h)+clamp(1rem,4svh,3rem))]">
        <div className="home-hero-grid mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] main:min-h-[min(calc(100svh-var(--header-h)-6rem),56rem)] main:grid-cols-12">
          <div className="home-hero-text flex flex-col items-start justify-center gap-6 pb-[clamp(2.5rem,7svh,5rem)] main:col-span-7 main:col-start-6 main:row-start-1">
            <h1 id="hero-title" className="home-hero-title max-w-[7.6em] font-display leading-[1.02] font-extrabold text-balance text-fg">
              {title.map((line, i) => (
                <Fragment key={i}>
                  {i > 0 ? " " : null}
                  <span className="block">{bidi(line)}</span>
                </Fragment>
              ))}
            </h1>
            <p className="max-w-[26em] font-display text-lead leading-[1.5] text-fg-2">{bidi(content.heroOffer)}</p>
            <div className="home-hero-actions mt-2 flex w-full flex-col items-start">
              <Button href="/shop" size="lg">
                לראות את העבודות
              </Button>
            </div>
          </div>

          <div className="home-hero-picture relative -mb-3 self-end main:col-span-5 main:col-start-1 main:row-start-1">
            <picture>
              <source media="(max-aspect-ratio: 10/11)" srcSet={`${DIR}/pour-wide-720.webp 720w, ${DIR}/pour-wide-1200.webp 1200w`} sizes="min(100vw, 40rem)" width={720} height={437} />
              <img
                src={`${DIR}/pour-tall-480.webp`}
                srcSet={`${DIR}/pour-tall-480.webp 480w, ${DIR}/pour-tall-800.webp 800w`}
                sizes="(min-width: 60rem) min(34vw, 30rem), 40vw"
                width={480}
                height={751}
                alt={ALT}
                fetchPriority="high"
                decoding="async"
                className="home-hero-img block h-auto"
              />
            </picture>
            <Seal className="home-hero-seal absolute bottom-[22%] end-[6%]" />
          </div>
        </div>
      </Band>

      {/* The short band the illustration stands on: ragged top, straight bottom. */}
      <Band ground="burgundy" edgeTop="ragged" edgeBottom="straight" padded={false} className="py-[clamp(1.75rem,4svh,2.5rem)]">
        <div className="mx-auto flex max-w-[var(--container)] flex-col gap-x-8 gap-y-1 stack:flex-row stack:items-center stack:justify-between">
          <Button href="/custom" variant="ghost" className="min-h-12 self-start stack:self-auto">
            לעצב משהו משלך
          </Button>
          <p className="text-small text-fg-2">האיורים בעמוד אינם צילומים של העבודות.</p>
        </div>
      </Band>
    </section>
  );
}
