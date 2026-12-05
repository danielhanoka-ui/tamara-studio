import type { Metadata } from "next";
import { Band } from "@/components/ui/Band";
import { Button } from "@/components/ui/Button";
import { Title } from "@/components/ui/Typography";
import { studioChatHref } from "@/components/site/links";
import { Illustration } from "@/content/Illustration";
import { PageTitle } from "@/content/PageHead";
import { getContent } from "@/features/content/data";
import { bidi, Paragraphs, withBreaks } from "@/features/content/PlainText";

export const metadata: Metadata = {
  title: "הסיפור שלי",
  description: "תמרה, מעצבת ויוצקת בסטודיו בחדרה: איך נולד העסק והחומרים שאני עובדת איתם.",
  alternates: { canonical: "/about" },
};

/** Rendered on request from the 60-second content cache; the admin clears it when Tamara saves (T109). */
export const revalidate = 60;

/**
 * The approved personal passage (docs/09 section 9.7) and the materials, as Tamara keeps them in the admin
 * ("תוכן האתר"; defaults in src/content/site-content.ts). There is no photograph of Tamara or the studio yet, so
 * the page has no picture slot: one illustration of the worktable, labelled as such, on the blush band that
 * carries her voice.
 */
export default async function AboutPage() {
  const { story, materials } = await getContent("about");
  return (
    <>
      {/* Her voice: a magazine opening on the blush paper. The story in a comfortable measure, one paragraph or more. */}
      <Band ground="blush" padded={false} className="pt-[clamp(2.5rem,7vw,7rem)] pb-[clamp(3.5rem,8vw,8rem)]">
        <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-12 main:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] main:items-end">
          <div className="flex min-w-0 flex-col gap-8">
            <PageTitle>הסיפור שלי</PageTitle>
            <div className="flex max-w-[34em] flex-col gap-4 border-s-[1.5px] border-fg ps-5 text-lead leading-[1.7] text-pretty text-fg" data-testid="story">
              <Paragraphs text={story} />
            </div>
          </div>
          <Illustration name="worktable" preload sizes="(min-width: 60rem) 32rem, 85vw" className="w-[min(92%,32rem)] justify-self-end" />
        </div>
      </Band>

      {materials.length ? (
        <Band ground="paper" aria-labelledby="materials">
          <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-8 main:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <Title id="materials">החומרים שאני עובדת איתם</Title>
            <ul className="border-t-[1.5px] border-fg">
              {materials.map((m) => (
                <li key={m.id} className="grid gap-x-8 gap-y-1 border-b border-line py-5 stack:grid-cols-[12rem_1fr]">
                  <h3 className="font-display text-subtitle leading-[1.25] font-semibold text-fg">{bidi(m.name)}</h3>
                  {m.text ? <p className="text-body text-fg-2">{withBreaks(m.text)}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        </Band>
      ) : null}

      {/* The one closing band, in the action ink, with the page's one primary action. */}
      <Band ground="action" aria-labelledby="talk">
        <div className="mx-auto grid max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-6 main:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] main:items-end">
          <div className="flex flex-col gap-4">
            <h2 id="talk" className="font-display text-statement-small leading-[1.04] font-extrabold text-fg">
              נדבר?
            </h2>
            <p className="max-w-[28em] font-display text-subtitle leading-[1.45] font-normal text-fg">יש לכם רעיון לבית, או מתנה שאתם מחפשים? אשמח לשמוע.</p>
          </div>
          <div>
            <Button href={studioChatHref} variant="whatsapp">
              לכתוב לי בוואטסאפ
            </Button>
          </div>
        </div>
      </Band>
    </>
  );
}
