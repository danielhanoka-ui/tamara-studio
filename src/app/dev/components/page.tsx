import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  Accordion,
  AvailabilityTag,
  Band,
  Button,
  ColorDrop,
  Divider,
  DrawnLine,
  EmptyState,
  EnvironmentBanner,
  Field,
  Flag,
  Frame,
  IndexList,
  Lead,
  MarksStrip,
  Note,
  Notice,
  Numeral,
  Ornament,
  Plate,
  Print,
  ProductCard,
  ProductRow,
  Seal,
  SiteNotice,
  SourceTag,
  Statement,
  StatusTimeline,
  Subtitle,
  Tag,
  TextInput,
  Title,
  type Ground,
} from "@/components/ui";
import { CardsDemo, ColorDemo, DedicationDemo, FieldsDemo, FilterDemo, QrDemo, StickyDemo } from "./demos";
import { sampleMaterials, sampleProducts } from "./sample";

export const metadata: Metadata = {
  title: "רכיבי העיצוב",
  robots: { index: false, follow: false },
};

/* ------------------------------------------------------------------------------------------------------------
 * Showcase helpers. Section: one component on paper with its usage note. Usage: the short note page agents read.
 * ---------------------------------------------------------------------------------------------------------- */

function Section({ id, title, usage, children, ground = "paper" }: { id: string; title: string; usage: ReactNode; children: ReactNode; ground?: Ground }) {
  return (
    <Band ground={ground} id={id} aria-labelledby={`${id}-h`} className="scroll-mt-4">
      <div className="mx-auto flex max-w-[var(--container)] flex-col gap-8">
        <div className="flex flex-col gap-3 border-t-[1.5px] border-fg pt-4">
          <Title id={`${id}-h`}>{title}</Title>
          <Usage>{usage}</Usage>
        </div>
        {children}
      </div>
    </Band>
  );
}

function Usage({ children }: { children: ReactNode }) {
  return <div className="max-w-[44rem] text-small leading-relaxed text-fg-2 [&_code]:font-body [&_code]:font-semibold [&_code]:text-fg [&_code]:[direction:ltr] [&_code]:[unicode-bidi:isolate]">{children}</div>;
}

function Label({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 font-body text-small font-semibold text-fg-2">{children}</h3>;
}

const grounds: Array<{ ground: Ground; name: string; owner: string; edgeTop?: "straight"; edgeBottom?: "straight" }> = [
  { ground: "paper", name: "נייר", owner: "ברירת המחדל של כל עמוד. דיו כהה, כפתור ראשי ורוד עם קו מתאר כהה, טבעת מיקוד כהה." },
  { ground: "dark", name: "יין כהה", owner: "צילומים אמיתיים, הכותרת התחתונה ובאנר ההדגמה. טקסט בצבע נייר, טבעת מיקוד ורודה, פינות הלוח בוורוד." },
  { ground: "blush", name: "ורוד פודרה", owner: "הקול של תמרה: הסיפור שלה והפתק שלה. כמו נייר, עם גוון שגיאה כהה יותר." },
  { ground: "burgundy", name: "בורדו", owner: "מה שמוצע: הקטלוג, היודאיקה ורשימת התוכן. טבעת מיקוד בצבע נייר.", edgeBottom: "straight" },
  { ground: "action", name: "ורוד מאובק", owner: "רצועת הסיום עם הפעולה הראשית, פעם אחת בעמוד לכל היותר. הכפתור הראשי כהה עם טקסט בצבע נייר. כאן הקצה העליון ישר, כי הוא נוגע ברצועת הבורדו.", edgeTop: "straight" },
];

/** Every component that must work on every ground, on one ground. */
function GroundDemo({ ground, name, owner, edgeTop, edgeBottom }: (typeof grounds)[number]) {
  const ink = ground === "dark" || ground === "burgundy" || ground === "action";
  const sample = sampleProducts[ground === "dark" ? 2 : ground === "burgundy" ? 3 : 1];
  return (
    <Band ground={ground} id={`ground-${ground}`} aria-labelledby={`ground-${ground}-h`} edgeTop={edgeTop} edgeBottom={edgeBottom} data-testid={`ground-${ground}`}>
      <div className="mx-auto grid max-w-[var(--container)] gap-12 main:grid-cols-[7fr_5fr]">
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h2 id={`ground-${ground}-h`} className="font-body text-small font-semibold text-fg-2">
              רקע: {name} <bdi className="font-normal">(band-{ground})</bdi>
            </h2>
            <p className="max-w-[40rem] text-small text-fg-2">{owner}</p>
          </div>
          <div>
            <Statement as="p" small>
              עבודת יד, אחת אחת.
            </Statement>
            {ground === "paper" ? <DrawnLine className="mt-2 w-[min(100%,22rem)]" /> : null}
          </div>
          <Lead>מגשים, תחתיות ויודאיקה מאפוקסי וגבס. אני יוצקת כל פריט בסטודיו הביתי שלי בחדרה.</Lead>
          <Title as="p">איך זה עובד</Title>
          <div className="flex flex-col gap-4 stack:flex-row stack:flex-wrap stack:items-center">
            <Button href="#ground-paper">לראות את העבודות</Button>
            <Button variant="secondary" href="#fields">
              לעצב משהו משלך
            </Button>
            <Button variant="ghost" href="#accordion">
              שאלות נפוצות
            </Button>
          </div>
          <div className="flex flex-col gap-4 stack:flex-row stack:flex-wrap stack:items-center">
            <Button variant="whatsapp" href="https://wa.me/972526595978" />
            <Button disabled>לא זמין</Button>
          </div>
          <div aria-hidden="true" className="flex items-end gap-6">
            <Numeral value={1} />
            <Numeral value={2} />
            <Numeral value={10} size="index" />
          </div>
          <div className="flex flex-col gap-4">
            <Notice tone="info">הסטודיו סגור בשבתות ובחגים.</Notice>
            <Notice tone="success" title="הפנייה נשלחה">
              אחזור אליכם בוואטסאפ, בדרך כלל תוך שעתיים.
            </Notice>
            <Notice tone="warning">
              הזמנות לפסח עד <bdi className="figures">25.3</bdi>
            </Notice>
            <Notice tone="error" title="ההודעה לא נשלחה">
              אפשר לנסות שוב בעוד רגע.
            </Notice>
          </div>
          <div className="flex flex-wrap gap-2">
            <AvailabilityTag availability={{ mode: "in_stock", qty: 2 }} />
            <AvailabilityTag availability={{ mode: "made_to_order", leadDays: 7 }} />
            <AvailabilityTag availability={{ mode: "one_of_a_kind", sold: false }} />
            <AvailabilityTag availability={{ mode: "one_of_a_kind", sold: true }} />
            <SourceTag type="handmade" />
            <Flag>ממתין לאישור</Flag>
          </div>
          <Note>המוצרים והמחירים כאן הם דוגמה בלבד.</Note>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-10">
          {ground !== "action" && sample ? (
            <Plate image={sample.images[0]} lean={ground === "dark" ? "end" : "start"} className="w-[min(100%,16rem)]" sizes="16rem" />
          ) : null}
          {ground === "paper" ? <Print label="איור: טיפת שרף, הדפס בשתי שכבות" width={64} height={80} ornament="drop" pull className="w-40" /> : null}
          {ground === "action" ? <Print label="איור: טיפת שרף, קו מתאר בלבד" width={64} height={80} ornament="drop" keyOnly className="w-28" /> : null}
          <div className="w-full max-w-[22rem]">
            <Field label={`שם מלא (על ${name})`} hint={ink ? "שדות נשארים על נייר מורם בכל רקע" : undefined}>
              <TextInput name={`name-${ground}`} autoComplete="off" />
            </Field>
          </div>
        </div>
      </div>
    </Band>
  );
}

const faq = [
  { id: "faq-time", title: "כמה זמן לוקח להכין פריט?", content: <p>רוב הפריטים מוכנים תוך שבוע עד עשרה ימי עבודה. יציקה צריכה זמן לייבוש, ואני לא ממהרת אותה.</p>, defaultOpen: true },
  { id: "faq-color", title: "אפשר לבחור כל גוון?", content: <p>כן, מתוך לוח הגוונים שלי. אם יש גוון שחסר, כתבו לי ונבדוק יחד.</p> },
  { id: "faq-name", title: "אפשר להוסיף שם או הקדשה?", content: <p>ברוב הפריטים כן. ההקדשה מופיעה בתצוגה לפני ההזמנה, כדי שתראו איך היא תיראה.</p> },
];

const details = [
  { id: "d-material", title: "חומר ומידות", content: <p>אפוקסי על בסיס עץ. קוטר <bdi>30</bdi> ס״מ, גובה <bdi>2</bdi> ס״מ.</p> },
  { id: "d-care", title: "טיפול ושמירה", content: <p>ניגוב במטלית לחה ורכה. בלי מדיח ובלי מיקרוגל.</p> },
  { id: "d-delivery", title: "מסירה ותשלום", content: <p>איסוף בתיאום בחדרה, או משלוח לכל הארץ. תשלום בביט או בהעברה.</p> },
];

const contents = [
  { href: "#grounds", label: "חמשת הרקעים" },
  { href: "#band", label: "רצועה" },
  { href: "#buttons", label: "כפתורים" },
  { href: "#type", label: "טיפוגרפיה ומספרים" },
  { href: "#fields", label: "שדות ושגיאות" },
  { href: "#notice", label: "הודעות" },
  { href: "#tags", label: "תגיות מצב" },
  { href: "#plate", label: "לוח (צילום)" },
  { href: "#print", label: "הדפס" },
  { href: "#ornaments", label: "קישוטים" },
  { href: "#cards", label: "מוצרים" },
  { href: "#index", label: "רשימת תוכן" },
  { href: "#colors", label: "טיפות גוון" },
  { href: "#dedication", label: "שדה הקדשה" },
  { href: "#filters", label: "צ׳יפים ולב" },
  { href: "#accordion", label: "שאלות" },
  { href: "#timeline", label: "התקדמות" },
  { href: "#qr", label: "חלון QR" },
  { href: "#empty", label: "מצב ריק" },
  { href: "#sticky", label: "סרגל דביק" },
];

/** Development only, like /dev/inquiry: a production build answers 404 (e2e/components.spec.ts runs on `next dev`). */
export default function ComponentsShowcase() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <EnvironmentBanner lead="אתר הדגמה.">המוצרים, המחירים והתמונות כאן הם דוגמה בלבד.</EnvironmentBanner>
      <SiteNotice tone="vacation">
        הסטודיו בהפסקה עד <bdi>12.3</bdi>. אפשר לכתוב לי, ואחזור כשאשוב
      </SiteNotice>
      <main id="main">
        <Band ground="paper">
          <header className="mx-auto grid max-w-[var(--container)] gap-10 main:grid-cols-[7fr_5fr]">
            <div className="flex flex-col gap-6">
              <Statement as="h1" small>
                רכיבי העיצוב.
              </Statement>
              <Lead>
                הבלוק וההדפס, בבורדו. כל רכיב בכל רקע שהוא יכול לשבת עליו, בכל המצבים. עמוד פנימי, לא לאינדוקס. החוזה: <bdi>docs/02</bdi>, סעיף{" "}
                <bdi>2.7</bdi>.
              </Lead>
              <Note>
                ייבוא מ־<bdi>@/components/ui</bdi>. רכיבים קוראים רק משתני תפקיד, כך שאותו קוד עובד על כל רקע: עוטפים ב־<bdi>Band</bdi> ולא מוסיפים וריאנט.
              </Note>
            </div>
            <nav aria-label="תוכן העמוד">
              <ul className="columns-2 gap-6 border-t border-line text-small">
                {contents.map((c) => (
                  <li key={c.href} className="break-inside-avoid border-b border-line">
                    <a href={c.href} className="flex min-h-11 items-center no-underline hover:underline">
                      {c.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </header>
        </Band>

        <div id="grounds">
          {grounds.map((g) => (
            <GroundDemo key={g.ground} {...g} />
          ))}
        </div>

        <Section
          id="band"
          title="רצועה"
          usage={
            <p>
              <code>{"<Band ground>"}</code> עם <code>paper</code> (ברירת מחדל), <code>blush</code>, <code>dark</code>, <code>burgundy</code> או <code>action</code>. מוסיפה את
              מחלקת הרקע, גרעין נייר מתחת לצעיף על רקעי נייר, כתמי דיו על רקעי דיו, וקצוות קרועים לרקעי דיו. <code>edgeTop</code>/<code>edgeBottom</code>{" "}
              = <code>straight</code> כששתי רצועות דיו נוגעות. <code>texture={"{false}"}</code> במסכי עבודה ליד שדות. ריפוד מטוקן הסקשן; בלי transform.
            </p>
          }
        >
          <p className="max-w-[40rem] text-body text-fg-2">החלק העליון של העמוד מראה את כל חמשת הרקעים. הבורדו ורצועת הפעולה נוגעות, ולכן הקצה ביניהן ישר.</p>
        </Section>

        <Section
          id="buttons"
          title="כפתורים"
          usage={
            <p>
              <code>{"<Button>"}</code> ראשי: קו מתאר בצבע המפתח של הרקע וגוש בצבע הפעולה, מוזז <bdi>3px</bdi> לסוף השורה ולמטה; נכנס לרישום בריחוף, במיקוד ובלחיצה.
              אחד למסך. <code>secondary</code>: הקו בלבד. <code>ghost</code>: מילה עם קו תחתון. <code>whatsapp</code>: הכפתור הראשי עם הסמליל, בלי ירוק. גדלים:{" "}
              <code>sm</code> <bdi>44px</bdi>, <code>md</code> <bdi>50px</bdi>, <code>lg</code> <bdi>60px</bdi>. <code>fullWidth</code> מצר את הראשי בגודל ההזחה.
              <code>buttonClasses()</code> לאלמנט משלכם.
            </p>
          }
        >
          <div className="flex flex-col gap-5 stack:flex-row stack:flex-wrap stack:items-center">
            <Button size="sm">קטן</Button>
            <Button>רגיל</Button>
            <Button size="lg">גדול</Button>
            <Button variant="secondary" size="sm">
              משני קטן
            </Button>
          </div>
          <div className="max-w-[24rem]">
            <Label>ברוחב מלא</Label>
            <div className="flex flex-col gap-4">
              <Button fullWidth>לשלוח לתמרה</Button>
              <Button fullWidth variant="secondary">
                לחזור
              </Button>
            </div>
          </div>
        </Section>

        <Section
          id="type"
          title="טיפוגרפיה ומספרים"
          usage={
            <p>
              <code>Statement</code> (משפט קצר עם נקודה, <bdi>800</bdi>; <code>small</code> לראשי עמודים), <code>Title</code> (<bdi>700</bdi>; <code>working</code> למסכי עבודה,{" "}
              <bdi>800</bdi>), <code>Subtitle</code> (<bdi>600</bdi>), <code>Lead</code> (שורת פתיחה; <code>serif</code> להצעה בשורה אחת). ברירת מחדל <code>h2</code>, ו־
              <code>as</code> לפי מבנה הכותרות. <code>Numeral</code>: שתי ספרות בצבע הפעולה עם קו מתאר מוזז, מוסתר מקוראי מסך, רק ברצף אמיתי; חוזרים על המספר בטקסט
              מוסתר בכותרת. <code>DrawnLine</code>: הקו היחיד שמצייר את עצמו, מתחת למשפט אחד בעמוד.
            </p>
          }
        >
          <div className="flex flex-col gap-6">
            <Statement as="p">כל פריט נוצק ביד.</Statement>
            <Title as="p" working>
              הפרטים שלכם
            </Title>
            <Subtitle as="p">מגש אפוקסי עגול</Subtitle>
            <Lead serif>משהו קטן שנשאר בבית הרבה זמן.</Lead>
          </div>
          <ol className="grid gap-8 stack:grid-cols-3">
            {["מספרים לי מה רוצים", "אני מכינה הדמיה", "יוצקת ומוסרת"].map((t, i) => (
              <li key={t} className="flex flex-col gap-4 border-t-[1.5px] border-fg pt-4">
                <Numeral value={i + 1} />
                <h3 className="font-display text-subtitle font-bold">
                  <span className="sr-only">{`שלב ${i + 1}: `}</span>
                  {t}
                </h3>
              </li>
            ))}
          </ol>
        </Section>

        <Section
          id="fields"
          title="שדות ושגיאות"
          usage={
            <p>
              <code>{"<Field label hint error optional id>"}</code> עוטף רכיב אחד: <code>TextInput</code>, <code>TextArea</code> או <code>Select</code>, ומחבר{" "}
              <code>id</code>, <code>aria-describedby</code> ו־<code>aria-invalid</code>. אימייל, טלפון ו־URL נכתבים משמאל לימין ומיושרים לסוף (<code>ltr</code> לקודים).
              שגיאה: גבול כפול בצבע השגיאה, הודעה מתחת עם ״!״ בעיגול. <code>ErrorSummary</code> בראש הטופס אחרי שליחה שנכשלה: מקבל מיקוד, קישורים לשדות. מנקים שגיאה
              ברגע שהשדה תקין. בלי קישוט, מרקם או הטיה ליד שדות.
            </p>
          }
        >
          <FieldsDemo />
        </Section>

        <Section
          id="notice"
          title="הודעות"
          usage={
            <p>
              <code>{"<Notice tone>"}</code>: <code>info</code> (i בעיגול), <code>success</code> (וי), <code>warning</code> (משולש), <code>error</code> (איקס בריבוע, בצבע
              השגיאה). שטוחה, פס <bdi>2px</bdi> בתחילת השורה. <code>Note</code>: אותיות קטנות וכנות. <code>SiteNotice</code>: פס עליון לחופשה או למועד אחרון.{" "}
              <code>EnvironmentBanner</code>: פס כהה דק מעל הכותרת באתר ההדגמה.
            </p>
          }
        >
          <div className="-mx-[var(--gutter)] flex flex-col gap-2">
            <SiteNotice tone="deadline" label="מועד אחרון לפני חג" action={{ href: "/c/judaica", label: "ליודאיקה לחג" }}>
              הזמנות לפסח עד <bdi>25.3</bdi>
            </SiteNotice>
            <SiteNotice tone="info" label="הודעה כללית">
              איסוף בחדרה או משלוח לכל הארץ
            </SiteNotice>
          </div>
        </Section>

        <Section
          id="tags"
          title="תגיות מצב"
          usage={
            <p>
              מסגרת דקה, רדיוס <bdi>2px</bdi>, וצורה לפני המילים: עיגול מלא = מוכן עכשיו, עיגול ריק = בהכנה לפי הזמנה, מעוין = פריט יחיד, ריבוע = נמכר או אזל, טיפה = עבודת
              יד, חצי עיגול = מודפס לפי הזמנה. ל־<code>Tag</code> הכללי: וי (<code>sage</code>), חצי עיגול (<code>sky</code>), משולש (<code>honey</code>), מעוין (
              <code>blush</code>), ריבוע (<code>linen</code>), קו (<code>outline</code>), או <code>mark</code>. <code>{'variant="type"'}</code> בלי מסגרת, לרשימות.{" "}
              <code>Flag</code>: מסגרת מקווקוות לדבר שלא אושר.
            </p>
          }
        >
          <div className="flex flex-col gap-6">
            <div>
              <Label>מקור</Label>
              <div className="flex flex-wrap gap-2">
                <SourceTag type="handmade" />
                <SourceTag type="supplied" />
                <SourceTag type="printful" />
              </div>
              <div className="mt-3 flex flex-col items-start gap-2">
                <SourceTag type="handmade" long />
                <SourceTag type="printful" long />
              </div>
            </div>
            <div>
              <Label>מצב</Label>
              <div className="flex flex-wrap gap-2">
                <AvailabilityTag availability={{ mode: "in_stock", qty: 2 }} />
                <AvailabilityTag availability={{ mode: "made_to_order", leadDays: 7 }} />
                <AvailabilityTag availability={{ mode: "one_of_a_kind", sold: false }} />
                <AvailabilityTag availability={{ mode: "one_of_a_kind", sold: true }} />
                <AvailabilityTag availability={{ mode: "in_stock", qty: 0 }} />
              </div>
              <div className="mt-3">
                <AvailabilityTag availability={{ mode: "made_to_order", leadDays: 7 }} long />
              </div>
            </div>
            <div>
              <Label>כלליות (הניהול)</Label>
              <div className="flex flex-wrap gap-2">
                <Tag tone="sage">שולם</Tag>
                <Tag tone="sky">בהכנה</Tag>
                <Tag tone="honey">חדש</Tag>
                <Tag tone="blush">ממתין לתשלום</Tag>
                <Tag tone="linen">נמסר</Tag>
                <Tag tone="outline">בוטל</Tag>
                <Tag tone="sage" size="sm">
                  קטן
                </Tag>
                <Flag>ממתין לאישור</Flag>
              </div>
            </div>
          </div>
        </Section>

        <Section
          id="plate"
          title="לוח (צילום)"
          usage={
            <p>
              <code>{"<Plate image lean caption>"}</code>: כל צילום וכל תמונת דוגמה. עובר דרך <code>ProductPhoto</code>. קו פנימי, שתי פינות משולשות (התחלה למעלה, סוף למטה),
              הטיה <code>start</code>/<code>end</code> שמתהפכת בימין לשמאל; שכנים נוטים לכיוונים מנוגדים. תמונות מ־<bdi>/graphics/sample/</bdi> מקבלות ״תמונה לדוגמה״
              אוטומטית. רוחב מההורה; <code>aspect</code> לחיתוך. על יין כהה ובורדו הפינות ורודות.
            </p>
          }
        >
          <div className="grid grid-cols-2 items-end gap-8 stack:grid-cols-3">
            {sampleProducts[0] ? <Plate image={sampleProducts[0].images[0]} lean="start" sizes="30vw" /> : null}
            {sampleProducts[4] ? <Plate image={sampleProducts[4].images[0]} lean="end" aspect="1 / 1" caption="הדפס ברכת הבית, בחיתוך ריבועי. תמונה לדוגמה" sizes="30vw" /> : null}
            {sampleProducts[5] ? <Plate image={sampleProducts[5].images[0]} lean="none" sizes="30vw" /> : null}
          </div>
        </Section>

        <Section
          id="print"
          title="הדפס"
          usage={
            <p>
              <code>{"<Print label width height>"}</code> עם <code>layers</code> (גוון, צבע שני, מפתח: קבצים בגודל זהה, רק מצילום אמיתי) או <code>ornament</code> (מסכות
              SVG). השכבות מוכפלות על הרקע, לכן רק על נייר; על רצועת הפעולה רק <code>keyOnly</code>. <code>pull</code>: נחשף בגלילה, רק כשתנועה מותרת. אף פעם לא transform,
              opacity, z-index, filter או isolation על העוטף.
            </p>
          }
        >
          <div className="flex flex-wrap items-end gap-10">
            <Print label="איור: עלה זהב, הדפס בשתי שכבות" width={64} height={64} ornament="flake" pull className="w-32" />
            <Print label="איור: קו יציקה, הדפס בשתי שכבות" width={160} height={40} ornament="pour" className="w-56" />
            <Print label="איור: רימון, הדפס בשתי שכבות (ליודאיקה בלבד)" width={64} height={72} ornament="pomegranate" className="w-28" />
          </div>
        </Section>

        <Section
          id="ornaments"
          title="קישוטים"
          usage={
            <p>
              מסכות בצבע אחד, ממולאות ב־currentColor ומוסתרות מקוראי מסך. לכל היותר קישוט אחד וחותם אחד במסך, ואף פעם לא ליד שדות. <code>Divider</code>,{" "}
              <code>MarksStrip</code> (בצבע הפעולה), <code>Seal</code> (בדיו החותם, מוטה <bdi>-8°</bdi>), <code>Frame</code> (סביב תרשים אחד), <code>Ornament</code>.
            </p>
          }
        >
          <Divider className="max-w-[40rem]" />
          <MarksStrip className="max-w-[40rem]" />
          <div className="flex flex-wrap items-center gap-8">
            <Seal />
            <Ornament name="drop" className="h-12 w-10 text-action" />
            <Ornament name="flake" className="size-10 text-fg" />
            <Ornament name="pour" className="h-8 w-32 text-fg" />
          </div>
          <Frame className="max-w-[30rem]">
            <p className="text-body">
              שלוש שכבות: גוון, צבע שני ומפתח. כל שכבה בצבע אחד, מוזזת מעט מהמפתח, כמו בהדפס עץ.
            </p>
          </Frame>
        </Section>

        <Section
          id="cards"
          title="מוצרים"
          usage={
            <p>
              <code>ProductCard</code>: לוח <bdi>4:5</bdi>, שם בסריף, מחיר, ותגיות כטקסט מתחת לקו שיער; הקישור נמתח על כל הפריט, הלב כפתור נפרד. <code>lean</code> מתחלף בין
              שכנים. <code>ProductRow</code>: שורת טקסט עם לוח קטן, לרשימות. לא לבנות רשת של כרטיסים זהים בכל רצועה.
            </p>
          }
        >
          <CardsDemo />
          <div className="max-w-[14rem]">
            <Label>בלי לב ובלי תגיות</Label>
            {sampleProducts[0] ? <ProductCard product={sampleProducts[0]} href="#cards" showHeart={false} tags={[]} /> : null}
          </div>
          <div className="max-w-[40rem]">
            <Label>שורות</Label>
            <ul className="border-t border-line">
              {sampleProducts.slice(1, 4).map((p, i) => (
                <li key={p.id}>
                  <ProductRow product={p} href="#cards" lean={i % 2 === 0 ? "end" : "start"} line={i === 0 ? "ארבע תחתיות, כל אחת שונה מעט" : undefined} />
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Band ground="burgundy" id="index" aria-labelledby="index-h">
          <div className="mx-auto flex max-w-[var(--container)] flex-col gap-10">
            <div className="grid gap-6 main:grid-cols-[8fr_4fr]">
              <div className="flex flex-col gap-4">
                <Statement id="index-h" small>
                  מה יש בסטודיו.
                </Statement>
                <Lead>
                  <bdi className="font-body font-semibold">IndexList</bdi>: רשימת תוכן על רצועת בורדו. מספר גדול בעמודה ברוחב <bdi>1.3</bdi> מגודלו, כותרת בסריף, שורה משנית וקו
                  שיער. שתי עמודות מ־<bdi>60rem</bdi>, השנייה מתחילה נמוך יותר.
                </Lead>
              </div>
            </div>
            <MarksStrip />
            <IndexList
              items={[
                { title: "מגשים", line: "עגולים ומלבניים, באפוקסי על עץ", href: "#index" },
                { title: "תחתיות", line: "סטים של ארבע ושש", href: "#index" },
                { title: "יודאיקה", line: "מגשי חלה, פמוטים וקופות צדקה", href: "#index", tag: <Tag tone="honey">חדש</Tag> },
                { title: "יצירות קיר", line: "פריטים יחידים, בגדלים שונים", href: "#index" },
                { title: "הדפסים", line: "מודפסים לפי הזמנה", href: "#index" },
                { title: "הזמנה אישית", line: "שם, הקדשה וגוון לבחירתכם", href: "#index" },
              ]}
            />
          </div>
        </Band>

        <Section
          id="colors"
          title="טיפות גוון"
          usage={
            <p>
              <code>ColorDropGroup</code>: קבוצת רדיו. כל טיפה כפתור עם שם הגוון; הנבחרת מקבלת קו מתאר וסימן וי. חצים מזיזים את הבחירה (שמאלה = קדימה בימין לשמאל), Home
              ו־End קופצים, Tab יוצא בצעד אחד. הטיפות נשארות עגולות, בלי צל.
            </p>
          }
        >
          <div className="flex flex-wrap items-end gap-5">
            {sampleMaterials.slice(0, 5).map((m, i) => (
              <span key={m.id} className="flex flex-col items-center gap-1.5 text-small">
                <ColorDrop color={m.color} kind={m.kind} selected={i === 0} />
                {m.name}
              </span>
            ))}
          </div>
          <ColorDemo />
        </Section>

        <Section id="dedication" title="שדה הקדשה" usage={<p>תווית גלויה, מונה תווים שמוכרז רק כשנשארים מעט, ותצוגה חיה. הגופן ״אישי״ הוא הסריף במשקל רגיל: אין יותר כתב יד.</p>}>
          <div className="max-w-[var(--container-narrow)]">
            <DedicationDemo />
          </div>
        </Section>

        <Section
          id="filters"
          title="צ׳יפים ולב"
          usage={
            <p>
              <code>FilterChips</code>/<code>Chip</code>: מלבן עם רדיוס <bdi>2px</bdi>; הנבחר ממולא בצבע הטקסט ועם וי. שורה אחת שנגללת לצד. <code>HeartToggle</code>:{" "}
              <code>floating</code> על לוח (ריבוע נייר), <code>plain</code> על רקע.
            </p>
          }
        >
          <FilterDemo />
        </Section>

        <Section id="accordion" title="שאלות" usage={<p>שורות details בין קווי שיער. השאלה בסריף, פלוס שמסתובב <bdi>45°</bdi> כשפתוח. כותרת לפחות <bdi>56px</bdi>; Enter ורווח.</p>}>
          <div className="max-w-[48rem]">
            <Label>שאלות נפוצות</Label>
            <Accordion items={faq} />
            <div className="mt-10">
              <Label>פרטי מוצר, אחד בכל פעם</Label>
              <Accordion items={details} exclusive name="product-details" />
            </div>
          </div>
        </Section>

        <Section
          id="timeline"
          title="התקדמות"
          usage={
            <p>
              <code>StatusTimeline</code> כ״הדפסה בסדרה״: גוש ממוספר לכל תחנה. הושלם = ממולא בצבע הטקסט; הנוכחי = מסגרת בצבע הפעולה, לא ממולא, עם המילים ״בשלב הזה״;
              השאר קו דק. <bdi>progress</bdi> אמיתי מוסתר, ושורת ספירה.
            </p>
          }
        >
          <StatusTimeline current={2} />
          <div>
            <Label>הכול הושלם</Label>
            <StatusTimeline current={6} label="מצב הזמנה שנמסרה" />
          </div>
        </Section>

        <Section id="qr" title="חלון QR" usage={<p>במחשב, במסלול הוואטסאפ. נייר, קו עליון, בלי צל. Escape סוגר, והמיקוד חוזר לכפתור.</p>}>
          <div>
            <QrDemo />
          </div>
        </Section>

        <Section id="empty" title="מצב ריק" usage={<p>קישוט קטן, משפט אחד בסריף, פעולה אחת.</p>}>
          <div className="grid gap-6 main:grid-cols-2">
            <div className="border-y border-line">
              <EmptyState message="עוד לא יצקתי משהו כזה. רוצים שננסה?" action={<Button href="/custom">להזמנה אישית</Button>} />
            </div>
            <EmptyState message="עוד לא נשמר כלום. לב קטן על פריט שומר אותו כאן" action={<Button variant="secondary" href="/shop">לקטלוג</Button>} />
          </div>
        </Section>

        <Section id="sticky" title="סרגל דביק" usage={<p>בתחתית המסך: נייר אטום, קו שיער אחד מעליו, בלי צל. מכבד את האזור הבטוח ונעלם כשהמקלדת פתוחה.</p>}>
          <p className="text-fg-2">הסרגל מוצג כאן בתחתית העמוד.</p>
        </Section>
      </main>
      <StickyDemo />
    </>
  );
}
