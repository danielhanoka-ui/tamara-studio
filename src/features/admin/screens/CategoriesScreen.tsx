"use client";

/**
 * "קטגוריות": the categories the public catalog is organised by. Add, rename, change the address and the
 * description, reorder, delete. Every change reaches the shop's chips, the category pages, the home page and
 * the sitemap at once (data/categories.ts).
 */
import { useMemo, useState } from "react";
import type { Category } from "@/core/schemas";
import { Button, Notice } from "@/components/ui";
import { createCategories, deleteCategory, reorderCategories, saveCategory } from "../data/categories";
import { useAdminData } from "../data/live";
import { categoryErrors, isHomeBandCategory, missingHomeBandCategories, moveItem, newCategoryId, nextCategorySort, productCounts, productsPhrase } from "../logic/catalog";
import { cleanSlugInput, slugify } from "../logic/slug";
import { useFeedback } from "../ui/feedback";
import { Section, TextArea, TextField } from "../ui/fields";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from "../ui/icons";
import { DraftNotice, Empty, PageHeader, Ready, rowList } from "../ui/layout";
import { useDraft } from "../ui/useDraft";

type Form = { name: string; slug: string; slugEdited: boolean; blurb: string };

const formSlug = (f: Form) => (f.slugEdited ? f.slug : f.name.trim() ? slugify(f.name) : "");

function CategoryForm({ initial, categories, onDone }: { initial: Category | null; categories: Category[]; onDone: () => void }) {
  const fb = useFeedback();
  const start = useMemo<Form>(() => (initial ? { name: initial.name, slug: initial.slug, slugEdited: true, blurb: initial.blurb } : { name: "", slug: "", slugEdited: false, blurb: "" }), [initial]);
  const draft = useDraft<Form>(`category:${initial?.id ?? "new"}`, start);
  const f = draft.value ?? start;
  const set = (patch: Partial<Form>) => draft.update((v) => ({ ...(v ?? f), ...patch }));
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  const locked = initial ? isHomeBandCategory(initial.id) : false;
  const slug = locked && initial ? initial.slug : formSlug(f);
  const others = categories.filter((c) => c.id !== initial?.id);
  const input = { name: f.name.trim(), slug, blurb: f.blurb.trim() };
  const errors = categoryErrors(input, others);
  // A taken address is said at once; the rest after the first try to save.
  const slugError = showErrors || errors.slug === "הכתובת הזו כבר בשימוש בקטגוריה אחרת" ? errors.slug : undefined;

  async function save() {
    if (Object.keys(errors).length) {
      setShowErrors(true);
      fb.toast(Object.values(errors)[0]!, "err");
      return;
    }
    if (initial && initial.slug !== slug) {
      const ok = await fb.confirm({
        title: "לשנות את הכתובת של הקטגוריה?",
        body: `הכתובת הקודמת, /c/${initial.slug}, תפסיק לעבוד ותציג ״העמוד לא נמצא״. קישורים ששיתפתם אליה לא יעברו לכתובת החדשה, /c/${slug}.`,
        confirm: "לשנות את הכתובת",
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const category: Category = initial ? { ...initial, ...input } : { id: newCategoryId(slug, categories.map((c) => c.id)), ...input, sort: nextCategorySort(categories) };
      const result = await saveCategory(category, initial);
      draft.clear();
      fb.saved(result, initial ? "הקטגוריה עודכנה" : "הקטגוריה נוספה");
      onDone();
    } catch (e) {
      fb.failed(e);
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    draft.clear();
    onDone();
  }

  return (
    <Section title={initial ? `עריכת ״${initial.name}״` : "קטגוריה חדשה"}>
      {draft.restored ? <DraftNotice onDiscard={() => draft.discard(start)} /> : null}
      <TextField id="cat-name" label="שם הקטגוריה" value={f.name} maxLength={40} required onChange={(e) => set({ name: e.target.value })} error={showErrors ? errors.name : undefined} />
      <TextField
        id="cat-slug"
        label="כתובת באתר"
        ltr
        value={slug}
        readOnly={locked}
        onChange={(e) => set({ slug: cleanSlugInput(e.target.value), slugEdited: true })}
        hint={
          locked ? (
            <>
              עמוד הבית מקשר לכתובת הזו, ולכן היא קבועה: <bdi dir="ltr">/c/{slug}</bdi>
            </>
          ) : f.slugEdited ? (
            <>
              אותיות לטיניות קטנות, ספרות ומקפים: <bdi dir="ltr">/c/{slug || "…"}</bdi>
            </>
          ) : (
            "נוצרת לבד מהשם. אפשר לשנות."
          )
        }
        error={slugError}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
      />
      <TextArea
        id="cat-blurb"
        label="שורת תיאור"
        value={f.blurb}
        maxLength={200}
        rows={2}
        onChange={(e) => set({ blurb: e.target.value })}
        hint={`מופיעה בראש עמוד הקטגוריה ובתוצאות החיפוש. ${f.blurb.length}/200`}
        error={showErrors ? errors.blurb : undefined}
      />
      <div className="flex gap-3">
        <Button size="sm" className="flex-1" disabled={saving} onClick={save}>
          לשמור
        </Button>
        <Button size="sm" variant="secondary" onClick={cancel}>
          ביטול
        </Button>
      </div>
    </Section>
  );
}

function List({ startNew, backToProduct }: { startNew: boolean; backToProduct?: string }) {
  const fb = useFeedback();
  const { categories, products } = useAdminData();
  const missingHome = useMemo(() => missingHomeBandCategories(categories), [categories]);

  async function createHome() {
    try {
      fb.saved(await createCategories(missingHome), missingHome.length > 1 ? "הקטגוריות נוצרו" : "הקטגוריה נוצרה");
    } catch (e) {
      fb.failed(e);
    }
  }
  const [editing, setEditing] = useState<Category | "new" | null>(startNew ? "new" : null);
  const counts = useMemo(() => productCounts(products), [products]);

  async function move(i: number, to: number) {
    if (to < 0 || to >= categories.length) return;
    try {
      await reorderCategories(moveItem(categories, i, to));
    } catch (e) {
      fb.failed(e);
    }
  }

  async function remove(c: Category) {
    const n = counts.get(c.id)?.total ?? 0;
    const body = [
      n === 0 ? "אין בה מוצרים." : n === 1 ? "מוצר אחד משויך אליה. הוא יישאר בקטלוג, רק בלי הקטגוריה הזו." : `${n} מוצרים משויכים אליה. הם יישארו בקטלוג, רק בלי הקטגוריה הזו.`,
      `העמוד /c/${c.slug} יציג ״העמוד לא נמצא״.`,
      isHomeBandCategory(c.id) ? "עמוד הבית מציג אותה ברצועה משלו; בלעדיה הרצועה תיעלם." : "",
    ]
      .filter(Boolean)
      .join(" ");
    const ok = await fb.confirm({ title: `למחוק את הקטגוריה ״${c.name}״?`, body, confirm: "למחוק את הקטגוריה", danger: true });
    if (!ok) return;
    try {
      fb.saved(await deleteCategory(c, products), "הקטגוריה נמחקה");
      if (editing !== null && editing !== "new" && editing.id === c.id) setEditing(null);
    } catch (e) {
      fb.failed(e);
    }
  }

  return (
    <>
      <PageHeader
        title="קטגוריות"
        back={backToProduct ? { href: `/admin/catalog/${backToProduct}`, label: "חזרה למוצר" } : { href: "/admin/more", label: "עוד" }}
        sub={
          <>
            הקטלוג באתר מסודר לפי הקטגוריות, בסדר שכאן, ולכל אחת עמוד משלה. עמוד הבית מציג ברצועות את הקטגוריות שכתובתן <bdi dir="ltr">home-decor</bdi> ו־
            <bdi dir="ltr">judaica</bdi>.
          </>
        }
        action={
          editing === null ? (
            <Button size="sm" icon={<PlusIcon size={20} />} onClick={() => setEditing("new")}>
              קטגוריה
            </Button>
          ) : undefined
        }
      />
      {editing !== null ? (
        <div className="mb-4">
          <CategoryForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} categories={categories} onDone={() => setEditing(null)} />
        </div>
      ) : null}
      {missingHome.length ? (
        <Notice className="mb-4" title="חסרות קטגוריות שעמוד הבית והתפריט מקשרים אליהן" data-testid="missing-home-categories">
          <p>
            {missingHome.map((c) => `״${c.name}״`).join(" ו־")}: בלי {missingHome.length > 1 ? "הן" : "היא"}, הקישורים בעמוד הבית ובתפריט מובילים לעמוד שלא נמצא.
          </p>
          <Button className="mt-2" size="sm" onClick={createHome}>
            {missingHome.length > 1 ? "ליצור אותן עכשיו" : "ליצור אותה עכשיו"}
          </Button>
        </Notice>
      ) : null}
      {categories.length === 0 ? (
        editing === null ? <Empty message="עוד אין קטגוריות. מוסיפים את הראשונה." action={<Button onClick={() => setEditing("new")}>להוסיף קטגוריה</Button>} /> : null
      ) : (
        <ul className={rowList} data-testid="categories-list">
          {categories.map((c, i) => {
            const count = counts.get(c.id) ?? { total: 0, published: 0 };
            return (
              <li key={c.id} className="flex flex-col gap-1 border-b border-line px-1 py-3" data-testid={`category-${c.id}`}>
                <span className="text-lead font-semibold">{c.name}</span>
                <span className="text-small text-fg-2">
                  <bdi dir="ltr">/c/{c.slug}</bdi> · {productsPhrase(count.total)}
                  {count.total ? ` · ${count.published} באתר` : ""}
                  {isHomeBandCategory(c.id) ? " · בעמוד הבית" : ""}
                </span>
                <div className="flex flex-wrap gap-1">
                  <Button variant="ghost" onClick={() => setEditing(c)}>
                    עריכה<span className="sr-only"> של {c.name}</span>
                  </Button>
                  <Button variant="ghost" className="text-error!" onClick={() => remove(c)}>
                    מחיקה<span className="sr-only"> של {c.name}</span>
                  </Button>
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                    className="ms-auto inline-flex size-12 cursor-pointer items-center justify-center rounded-control hover:bg-line disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowUpIcon size={20} />
                    <span className="sr-only">להזיז למעלה: {c.name}</span>
                  </button>
                  <button
                    type="button"
                    disabled={i === categories.length - 1}
                    onClick={() => move(i, i + 1)}
                    className="inline-flex size-12 cursor-pointer items-center justify-center rounded-control hover:bg-line disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowDownIcon size={20} />
                    <span className="sr-only">להזיז למטה: {c.name}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function CategoriesScreen({ startNew = false, backToProduct }: { startNew?: boolean; backToProduct?: string }) {
  return (
    <Ready>
      <List startNew={startNew} backToProduct={backToProduct} />
    </Ready>
  );
}
