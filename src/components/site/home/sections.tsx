import Link from "next/link";
import { Accordion } from "@/components/ui/Accordion";
import { Band } from "@/components/ui/Band";
import { Button } from "@/components/ui/Button";
import { DrawnLine, Ornament } from "@/components/ui/Ornaments";
import { ProductRow } from "@/components/ui/ProductRow";
import { Lead, Numeral, Statement, Subtitle, Title } from "@/components/ui/Typography";
import { answeredFaq } from "@/core/content";
import { formatPrice } from "@/core/format";
import type { FaqItem, HomeContent, Product } from "@/core/schemas";
import { wishlistProduct } from "@/features/catalog/CatalogGrid";
import { occasions } from "@/features/catalog/requests";
import { WishlistHeart } from "@/features/catalog/WishlistHeart";
import { bidi, Paragraphs } from "@/features/content/PlainText";
import { studioChatHref } from "../links";

/*
 * The home page, band by band, in buying order (docs/design/00 sections 5 and 10.2). Each band is composed on its
 * own: unequal splits on a 12-column grid from 60rem, a second column that starts lower, light and dark grounds in
 * turn. Every sentence is the site's existing copy; the story blocks Tamara may want to change come from the admin.
 */

const container = "mx-auto max-w-[var(--container)]";
const grid = "grid gap-x-[var(--gutter)] gap-y-10 main:grid-cols-12";
/** A text link set as a link: underlined, a 48px target. */
const textLink = "inline-flex min-h-12 items-center font-semibold text-fg underline decoration-1 underline-offset-[0.25em] hover:decoration-2";

/** Band 2, what you get: the four answers to the usual worries, as type between hairlines. */
export function TrustStrip() {
  const items = ["עבודת יד", "התאמה אישית", "איסוף בחדרה או משלוח לכל הארץ", "חשבונית מסודרת"];
  return (
    <Band ground="paper" aria-label="מה חשוב לדעת" className="pt-[clamp(3rem,6vw,5.5rem)] pb-0">
      <ul className={`${container} grid gap-x-[var(--gutter)] stack:grid-cols-2 main:grid-cols-12`}>
        {items.map((text, i) => (
          <li
            key={text}
            className={[
              "border-t-[1.5px] border-fg pt-3 pb-6 font-display text-subtitle leading-[1.2] font-semibold text-balance text-fg",
              // Unequal widths on a 12-column grid: 2, 3, 4, 3.
              ["main:col-span-2", "main:col-span-3", "main:col-span-4", "main:col-span-3"][i],
            ].join(" ")}
          >
            {text}
          </li>
        ))}
      </ul>
    </Band>
  );
}

/** Band 3, how it works: the real three-step sequence, the only numerals on the page. */
export function HowItWorks() {
  const steps = [
    { title: "בוחרים או מעצבים.", text: "מוצאים פריט בקטלוג, או בוחרים גוונים והקדשה בהדמיה." },
    { title: "מדברים איתי בוואטסאפ.", text: "אני בודקת זמינות וחוזרת עם מחיר וזמן הכנה." },
    { title: "אני מכינה ומוסרת.", text: "איסוף בתיאום בחדרה, או משלוח לכל הארץ." },
  ];
  return (
    <Band ground="paper" aria-labelledby="how" className="pt-[calc(var(--section)*0.6)]">
      <div className={container}>
        <div className="max-w-[40rem]">
          <Title id="how">איך זה עובד</Title>
          <DrawnLine className="mt-1 w-[min(100%,17rem)]" />
          <Lead className="mt-5">אין כאן קופה. כל הזמנה מתחילה בשיחה קצרה איתי.</Lead>
        </div>
        <ol className="mt-12 grid gap-x-[var(--gutter)] gap-y-10 main:mt-16 main:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className={i === 1 ? "main:mt-[clamp(4rem,12svh,7.5rem)]" : undefined}>
              <Numeral value={i + 1} />
              <div className="mt-4 border-t-[1.5px] border-fg pt-4">
                <h3 className="font-display text-subtitle leading-[1.25] font-bold text-fg">
                  <span className="sr-only">{i + 1}. </span>
                  {s.title}
                </h3>
                <p className="mt-2 max-w-[28em] text-fg-2">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Band>
  );
}

/**
 * Band 4, the catalogue, on burgundy (what is offered). Two differently composed parts: home décor as rows of type
 * with small sample plates (title at the inline start, rows in the wider column), then Judaica as a plain list
 * of names and prices with the title on the other side.
 */
export function CatalogueBand({ homeDecor, judaica, judaicaBlurb }: { homeDecor: Product[]; judaica: Product[]; judaicaBlurb?: string }) {
  if (!homeDecor.length && !judaica.length) return null;
  return (
    <Band as="div" ground="burgundy" className="z-[1]">
      <div className={container}>
        {homeDecor.length ? <FeaturedHomeDecor products={homeDecor} /> : null}
        {judaica.length ? <JudaicaStrip products={judaica} blurb={judaicaBlurb} separated={homeDecor.length > 0} /> : null}
      </div>
    </Band>
  );
}

function FeaturedHomeDecor({ products }: { products: Product[] }) {
  return (
    <section aria-labelledby="featured" className={grid}>
      <div className="flex flex-col items-start gap-4 main:col-span-4">
        <Title id="featured">עיצוב לבית</Title>
        <Lead>עבודות נבחרות</Lead>
        <Link href="/c/home-decor" className={textLink}>
          לכל העיצוב לבית
        </Link>
      </div>
      <ul className="grid gap-x-[var(--gutter)] border-t border-line main:col-span-8 min-[72rem]:grid-cols-2 min-[72rem]:border-t-0">
        {products.map((p, i) => (
          <li key={p.id} className={i < 2 ? "relative min-[72rem]:border-t min-[72rem]:border-line" : "relative"} data-testid="product-card">
            {/* The heart sits over the row's inline end; the row keeps that space free. */}
            <ProductRow product={p} lean={i % 2 ? "end" : "start"} className="pe-14" />
            <div className="absolute top-5 end-0 z-10">
              <WishlistHeart product={wishlistProduct(p)} appearance="plain" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function JudaicaStrip({ products, blurb, separated }: { products: Product[]; blurb?: string; separated: boolean }) {
  return (
    <section aria-labelledby="judaica" className={`${grid} ${separated ? "mt-[var(--section)] border-t border-line-strong pt-10" : ""}`}>
      <div className="flex flex-col items-start gap-4 main:col-span-4 main:col-start-9 main:row-start-1 main:pt-6">
        <Ornament name="pomegranate" className="size-14 text-action" />
        <Title id="judaica">יודאיקה</Title>
        <Lead>לשבת ולחג</Lead>
        {blurb ? <p className="max-w-[30em] text-fg-2">{blurb}</p> : null}
      </div>
      <div className="main:col-span-7 main:col-start-1 main:row-start-1">
        <ul aria-label="פריטי יודאיקה" className="border-t border-line">
          {products.slice(0, 4).map((p) => (
            <li key={p.id} className="relative flex items-center gap-4 border-b border-line py-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1 stack:flex-row stack:items-baseline stack:justify-between stack:gap-6">
                <h3 className="font-display text-subtitle leading-[1.2] font-semibold text-fg">
                  <Link href={`/p/${p.slug}`} className="no-underline after:absolute after:inset-0 after:content-[''] hover:underline">
                    {p.name}
                  </Link>
                </h3>
                <p className="shrink-0 text-body text-fg-2">
                  <bdi className="figures">{formatPrice(p.price)}</bdi>
                </p>
              </div>
              <div className="relative z-10">
                <WishlistHeart product={wishlistProduct(p)} appearance="plain" />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8">
          <Button href="/c/judaica" variant="secondary">
            לכל היודאיקה
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * Band 5, who is behind it, on blush (Tamara's own voice). The greeting and the link to her story at the inline
 * start, with the works that last left her table beneath; her worktable hung lower on the other side. The full
 * story stays on /about. The greeting, the teaser and the line under it are edited in the admin ("תוכן האתר").
 */
export function MeetTamara({ recent, content }: { recent: Product[]; content: Pick<HomeContent, "meetTitle" | "meetText" | "meetClosing"> }) {
  const works = recent.slice(0, 4);
  return (
    <Band ground="blush" aria-labelledby="hi" className="-mt-4 pt-[calc(var(--section)+1rem)]">
      <div className={`${container} ${grid}`}>
        <div className="flex flex-col items-start gap-5 main:col-span-5">
          <Title id="hi">{bidi(content.meetTitle)}</Title>
          <Paragraphs text={content.meetText} className="max-w-[30em] text-lead leading-[1.6] text-fg" />
          {content.meetClosing ? <p className="max-w-[14em] font-display text-title leading-[1.15] font-normal text-balance text-fg">{bidi(content.meetClosing)}</p> : null}
          <div className="mt-3">
            <Button href="/about" variant="secondary">
              לסיפור שלי
            </Button>
          </div>

          {works.length >= 3 ? (
            <section aria-labelledby="studio" className="mt-12 w-full main:mt-20">
              <Subtitle as="h2" id="studio">
                מהשולחן שלי
              </Subtitle>
              <p className="mt-1 text-fg-2">עבודות שיצאו לאחרונה מהסטודיו.</p>
              <ul className="mt-4 border-t border-line">
                {works.map((p) => (
                  <li key={p.id} className="border-b border-line">
                    <Link href={`/p/${p.slug}`} className="flex min-h-12 items-center py-2 font-display text-lead text-fg no-underline hover:underline">
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* The worktable, hung lower on the other side. An illustration, so it says so. */}
        <figure className="m-0 self-start main:col-span-6 main:col-start-7 main:mt-[clamp(6rem,14vw,13rem)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- ink on transparency must not be re-encoded */}
          <img
            src="/print/illustrations/worktable-720.webp"
            srcSet="/print/illustrations/worktable-720.webp 720w, /print/illustrations/worktable-1200.webp 1200w"
            sizes="(min-width: 60rem) min(42vw, 40rem), 92vw"
            width={720}
            height={555}
            loading="lazy"
            decoding="async"
            alt="איור: שולחן העבודה בסטודיו: צנצנות פיגמנט, כוס ערבוב, מטלית ומגש עגול"
            className="block h-auto w-full max-w-[40rem]"
          />
          <figcaption className="mt-2 text-micro text-fg-2">איור</figcaption>
        </figure>
      </div>
    </Band>
  );
}

/** Band 6, gifts by occasion: the six occasions as large type between hairlines, each opening the custom order. */
export function GiftOccasions() {
  return (
    <Band ground="paper" aria-labelledby="gifts">
      <div className={container}>
        <div className="flex flex-col items-start gap-4 stack:flex-row stack:items-end stack:justify-between">
          <div>
            <Title id="gifts">מתנות לפי אירוע</Title>
            <Lead className="mt-3">מחפשים מתנה?</Lead>
          </div>
          <Link href="/c/gifts" className={textLink}>
            לכל המתנות
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-x-[var(--gutter)] stack:grid-cols-3">
          {occasions.map((o) => (
            <li key={o.key} className="border-t border-line-strong">
              <Link
                href={`/custom?occasion=${o.key}`}
                className="flex min-h-12 items-start pt-3 pb-8 font-display text-subtitle leading-[1.15] font-bold text-fg no-underline hover:underline main:text-title"
              >
                {o.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Band>
  );
}

/** Band 7, the closing band: the one action-colour band, with the page's primary action (dark fill here). */
export function ClosingBand() {
  return (
    <Band ground="action" aria-labelledby="closing">
      <div className={`${container} ${grid} main:items-end`}>
        <div className="main:col-span-8">
          <Statement id="closing" small>
            אפשר פשוט לשאול אותי.
          </Statement>
          <Lead className="mt-4">אני עונה אישית.</Lead>
        </div>
        <div className="main:col-span-4 main:justify-self-end">
          <Button href={studioChatHref} variant="whatsapp" size="lg">
            לשאול את תמרה
          </Button>
        </div>
      </div>
    </Band>
  );
}

/**
 * Band 8, questions: the first three questions Tamara has answered in the admin (the FAQ in "תוכן האתר"), with a
 * link to all of them. With none answered, the band is left out.
 */
export function Questions({ items }: { items: readonly FaqItem[] }) {
  const faq = answeredFaq(items).slice(0, 3).map((q) => ({ id: `home-${q.id}`, title: bidi(q.question), content: <Paragraphs text={q.answer} /> }));
  if (!faq.length) return null;
  return (
    <Band ground="paper" aria-labelledby="questions">
      <div className={`${container} ${grid}`}>
        <div className="flex flex-col items-start gap-4 main:col-span-5">
          <Title id="questions">עוד שאלה?</Title>
          <Link href="/faq" className={textLink}>
            לכל השאלות הנפוצות
          </Link>
        </div>
        <Accordion items={faq} exclusive name="home-faq" className="main:col-span-7" />
      </div>
    </Band>
  );
}
