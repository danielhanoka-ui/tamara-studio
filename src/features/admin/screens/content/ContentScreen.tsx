"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Button, Notice } from "@/components/ui";
import { contentHref, contentPages, defaultContent, isDefaultField } from "@/core/content";
import { contentLimits as L, type AboutMaterial, type CareRow, type ContentPage, type FaqItem, type PageContent, type SiteContent } from "@/core/schemas";
import { saveSiteContent, useSiteContent } from "../../data/content";
import { contentErrors, contentFieldId, pageTitle } from "../../logic/contentErrors";
import { useFeedback } from "../../ui/feedback";
import { Section, TextArea, TextField } from "../../ui/fields";
import { ActionBar, DraftNotice, FormErrors, PageHeader, Ready, StatusTag } from "../../ui/layout";
import { useDraft } from "../../ui/useDraft";
import { ListEditor } from "./ListEditor";

/**
 * "תוכן האתר" (T109): the copy of the home page, /about, /faq and /care, one section per page. Plain text only;
 * a blank line starts a new paragraph. One save for the whole screen; each changed page is stored, logged and
 * refreshed on the site. Legal pages are not here: their wording is a lawyer's.
 */

/** A draft restored from the phone, kept only if it still has the shape of this version of the screen. */
function usable(draft: SiteContent | null, stored: SiteContent): SiteContent | null {
  if (!draft || typeof draft !== "object") return null;
  const out = {} as Record<ContentPage, unknown>;
  for (const p of contentPages) {
    const page = (draft as Record<string, unknown>)[p];
    if (!page || typeof page !== "object") return null;
    out[p] = { ...stored[p], ...page };
  }
  return out as SiteContent;
}

const linkClass = "inline-flex min-h-12 shrink-0 items-center font-semibold text-fg underline decoration-1 underline-offset-[0.25em] hover:decoration-2";

function SeeOnSite({ page }: { page: ContentPage }) {
  return (
    <a href={contentHref[page]} target="_blank" rel="noopener" className={linkClass}>
      לראות באתר<span className="sr-only">: {pageTitle[page]} (נפתח בלשונית חדשה)</span>
    </a>
  );
}

type Setter = <P extends ContentPage>(page: P, patch: Partial<PageContent<P>>) => void;

/** What the field components below need from the form: the values, the setter, errors and the confirm dialog. */
type Edit = {
  s: SiteContent;
  set: Setter;
  errorOf: (fieldId: string) => string | null;
  confirm: ReturnType<typeof useFeedback>["confirm"];
};

/** "Back to the original text" under a field that differs from it, after a confirmation. */
function Reset<P extends ContentPage>({ edit, page, field, label }: { edit: Edit; page: P; field: keyof PageContent<P> & string; label: string }) {
  if (isDefaultField(page, field, (edit.s[page] as Record<string, unknown>)[field])) return null;
  return (
    <div>
      <Button
        variant="ghost"
        onClick={async () => {
          if (await edit.confirm({ title: "לחזור לנוסח המקורי?", body: "מה שכתוב כאן יוחלף בנוסח שהאתר עלה איתו. אפשר עדיין לא לשמור.", confirm: "לחזור למקור" }))
            edit.set(page, { [field]: (defaultContent[page] as Record<string, unknown>)[field] } as Partial<PageContent<P>>);
        }}
      >
        לנוסח המקורי<span className="sr-only">: {label}</span>
      </Button>
    </div>
  );
}

/** A text field of one page, with its limit, its error and its reset. */
function PageText<P extends ContentPage>({
  edit,
  page,
  field,
  label,
  hint,
  max,
  rows,
}: {
  edit: Edit;
  page: P;
  field: keyof PageContent<P> & string;
  label: string;
  hint?: ReactNode;
  max: number;
  rows?: number;
}) {
  const id = contentFieldId(page, field);
  const value = String((edit.s[page] as Record<string, unknown>)[field] ?? "");
  const onChange = (v: string) => edit.set(page, { [field]: v } as Partial<PageContent<P>>);
  const props = {
    id,
    label,
    value,
    maxLength: max,
    error: edit.errorOf(id),
    hint: (
      <>
        {hint ? <>{hint} </> : null}
        עד <bdi>{max}</bdi> תווים.
      </>
    ),
  };
  return (
    <div className="flex flex-col gap-1">
      {rows ? <TextArea {...props} rows={rows} onChange={(e) => onChange(e.target.value)} /> : <TextField {...props} onChange={(e) => onChange(e.target.value)} />}
      <Reset edit={edit} page={page} field={field} label={label} />
    </div>
  );
}

function Form({ stored }: { stored: SiteContent }) {
  const fb = useFeedback();
  const draft = useDraft<SiteContent>("content", stored);
  const s = usable(draft.value, stored) ?? stored;
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(stored), [s, stored]);
  const errors = attempt > 0 ? contentErrors(s) : [];
  const errorOf = (fieldId: string) => errors.find((e) => e.fieldId === fieldId)?.message ?? null;

  function set<P extends ContentPage>(page: P, patch: Partial<PageContent<P>>) {
    draft.update((v) => {
      const base = usable(v, stored) ?? stored;
      return { ...base, [page]: { ...base[page], ...patch } };
    });
  }

  async function save() {
    if (contentErrors(s).length) {
      setAttempt((a) => a + 1);
      return;
    }
    setSaving(true);
    try {
      fb.saved(await saveSiteContent(s, stored), "התוכן נשמר. הוא יופיע באתר תוך דקה");
      draft.clear();
      setAttempt(0);
    } catch (e) {
      fb.failed(e);
    } finally {
      setSaving(false);
    }
  }

  const edit: Edit = { s, set, errorOf, confirm: fb.confirm };

  const faqAnswered = s.faq.items.filter((q) => q.question.trim() && q.answer.trim()).length;

  return (
    <>
      <PageHeader
        title="תוכן האתר"
        back={{ href: "/admin/more", label: "עוד" }}
        sub="הטקסטים של דף הבית, הסיפור, השאלות הנפוצות ועמוד הטיפול. טקסט רגיל בלבד: שורה ריקה מתחילה פסקה חדשה. אחרי השמירה השינוי מופיע באתר תוך דקה."
      />
      {draft.restored && dirty ? <DraftNotice onDiscard={() => draft.discard(stored)} /> : null}
      <FormErrors errors={errors.map((e) => ({ fieldId: e.fieldId, message: `${e.label}: ${e.message}` }))} attempt={attempt} />

      <nav aria-label="חלקי המסך" className="mb-6 flex flex-wrap gap-x-5">
        {contentPages.map((p) => (
          <a key={p} href={`#content-${p}`} className={linkClass}>
            {pageTitle[p]}
          </a>
        ))}
      </nav>

      <div className="flex flex-col gap-10">
        <Section title={pageTitle.home} id="content-home" aside={<SeeOnSite page="home" />}>
          <PageText edit={edit} page="home" field="heroTitle" label="הכותרת הראשית" rows={2} max={L.heroTitle} hint={`כל שורה מופיעה בשורה משלה, עד ${L.heroTitleLines} שורות.`} />
          <PageText edit={edit} page="home" field="heroOffer" label="המשפט שמתחת לכותרת" rows={2} max={L.heroOffer} />
          <PageText edit={edit} page="home" field="meetTitle" label="הכותרת בפס עליי" max={L.meetTitle} hint="למשל: היי, אני תמרה." />
          <PageText edit={edit} page="home" field="meetText" label="כמה מילים עליי" rows={3} max={L.meetText} hint="טעימה קצרה. הסיפור המלא בעמוד ״הסיפור שלי״." />
          <PageText edit={edit} page="home" field="meetClosing" label="שורת הסיום בפס עליי" max={L.meetClosing} hint="אפשר להשאיר ריק." />
        </Section>

        <Section title={pageTitle.about} id="content-about" aside={<SeeOnSite page="about" />}>
          <PageText edit={edit} page="about" field="story" label="הסיפור" rows={8} max={L.story} hint="שורה ריקה מתחילה פסקה חדשה." />
          <ListEditor<AboutMaterial>
            id={contentFieldId("about", "materials")}
            legend="החומרים שאני עובדת איתם"
            items={s.about.materials}
            onChange={(materials) => set("about", { materials })}
            max={L.materials}
            addLabel="להוסיף חומר"
            create={(id) => ({ id, name: "", text: "" })}
            itemTitle={(_, i) => `חומר ${i + 1}`}
            itemName={(m, i) => m.name.trim() || `חומר ${i + 1}`}
            confirmRemove={{ title: "למחוק את החומר?", body: "הוא יורד מהעמוד אחרי השמירה." }}
            renderItem={(m, update) => (
              <>
                <TextField id={contentFieldId("about", "materials", m.id, "name")} label="שם החומר" value={m.name} maxLength={L.materialName} error={errorOf(contentFieldId("about", "materials", m.id, "name"))} onChange={(e) => update({ name: e.target.value })} />
                <TextArea id={contentFieldId("about", "materials", m.id, "text")} label="כמה מילים עליו" rows={2} value={m.text} maxLength={L.materialText} error={errorOf(contentFieldId("about", "materials", m.id, "text"))} onChange={(e) => update({ text: e.target.value })} />
              </>
            )}
          />
          <Reset edit={edit} page="about" field="materials" label="החומרים" />
        </Section>

        <Section title={pageTitle.faq} id="content-faq" aside={<SeeOnSite page="faq" />}>
          <Notice tone="info">
            באתר מופיעות רק שאלות שיש להן תשובה, בסדר שכאן. שלוש הראשונות מופיעות גם בדף הבית. עכשיו יש תשובה ל־<bdi>{faqAnswered}</bdi> מתוך <bdi>{s.faq.items.length}</bdi>.
          </Notice>
          <ListEditor<FaqItem>
            id={contentFieldId("faq", "items")}
            legend="השאלות"
            items={s.faq.items}
            onChange={(items) => set("faq", { items })}
            max={L.faqItems}
            addLabel="להוסיף שאלה"
            create={(id) => ({ id, question: "", answer: "" })}
            itemTitle={(_, i) => `שאלה ${i + 1}`}
            itemName={(q, i) => q.question.trim() || `שאלה ${i + 1}`}
            confirmRemove={{ title: "למחוק את השאלה?", body: "השאלה והתשובה יירדו מהאתר אחרי השמירה." }}
            renderItem={(q, update) => (
              <>
                {q.answer.trim() ? null : (
                  <div>
                    <StatusTag tone="honey">בלי תשובה: לא מופיעה באתר</StatusTag>
                  </div>
                )}
                <TextField id={contentFieldId("faq", "items", q.id, "question")} label="שאלה" value={q.question} maxLength={L.question} error={errorOf(contentFieldId("faq", "items", q.id, "question"))} onChange={(e) => update({ question: e.target.value })} />
                <TextArea
                  id={contentFieldId("faq", "items", q.id, "answer")}
                  label="תשובה"
                  rows={3}
                  value={q.answer}
                  maxLength={L.answer}
                  hint="שורה ריקה מתחילה פסקה חדשה."
                  error={errorOf(contentFieldId("faq", "items", q.id, "answer"))}
                  onChange={(e) => update({ answer: e.target.value })}
                />
              </>
            )}
          />
          <Reset edit={edit} page="faq" field="items" label="השאלות" />
        </Section>

        <Section title={pageTitle.care} id="content-care" aside={<SeeOnSite page="care" />}>
          <ListEditor<CareRow>
            id={contentFieldId("care", "rows")}
            legend="טבלת הטיפול"
            hint="לכל חומר: מה כן ומה לא."
            items={s.care.rows}
            onChange={(rows) => set("care", { rows })}
            max={L.careRows}
            addLabel="להוסיף שורה"
            create={(id) => ({ id, material: "", yes: "", no: "" })}
            itemTitle={(_, i) => `שורה ${i + 1}`}
            itemName={(r, i) => r.material.trim() || `שורה ${i + 1}`}
            confirmRemove={{ title: "למחוק את השורה?", body: "היא יורדת מהטבלה אחרי השמירה." }}
            renderItem={(r, update) => (
              <>
                <TextField id={contentFieldId("care", "rows", r.id, "material")} label="החומר" value={r.material} maxLength={L.careMaterial} error={errorOf(contentFieldId("care", "rows", r.id, "material"))} onChange={(e) => update({ material: e.target.value })} />
                <TextArea id={contentFieldId("care", "rows", r.id, "yes")} label="מה כן" rows={2} value={r.yes} maxLength={L.careCell} error={errorOf(contentFieldId("care", "rows", r.id, "yes"))} onChange={(e) => update({ yes: e.target.value })} />
                <TextArea id={contentFieldId("care", "rows", r.id, "no")} label="מה לא" rows={2} value={r.no} maxLength={L.careCell} error={errorOf(contentFieldId("care", "rows", r.id, "no"))} onChange={(e) => update({ no: e.target.value })} />
              </>
            )}
          />
          <Reset edit={edit} page="care" field="rows" label="טבלת הטיפול" />
          <PageText edit={edit} page="care" field="foodContact" label="מגע עם מזון" rows={3} max={L.foodContact} hint="מופיע מתחת לטבלה." />
        </Section>
      </div>

      <ActionBar>
        <Button className="flex-1" disabled={saving || !dirty} onClick={save}>
          {dirty ? "לשמור את התוכן" : "הכל שמור"}
        </Button>
      </ActionBar>
    </>
  );
}

function Loader() {
  const { ready, error, content } = useSiteContent();
  if (error) {
    return (
      <>
        <PageHeader title="תוכן האתר" back={{ href: "/admin/more", label: "עוד" }} />
        <Notice tone="error">{error === "permission" ? "אין הרשאה לקרוא את התוכן. כדאי להתחבר מחדש." : "לא הצלחתי לטעון את התוכן. אפשר לנסות שוב בעוד רגע."}</Notice>
      </>
    );
  }
  if (!ready) {
    return (
      <p role="status" className="py-16 text-center text-fg-2">
        טוען…
      </p>
    );
  }
  return <Form stored={content} />;
}

export function ContentScreen() {
  return (
    <Ready>
      <Loader />
    </Ready>
  );
}
