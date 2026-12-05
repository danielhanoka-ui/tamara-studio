"use client";

/**
 * "הוספת מוצר" (docs/05 section 5.2), steps 1, 2, 4 and 5. Step 3, the automatic suggestions for name,
 * description, tags and alt text (idea #19), is a later phase; its place is marked below.
 * Everything typed is kept as a local draft until it is saved.
 */
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Product, ProductStatus } from "@/core/schemas";
import { Button, Chip, cx, FieldError, Notice, ProductCard } from "@/components/ui";
import { useAdminData } from "../../data/live";
import { deleteProduct, duplicateProduct, saveProduct } from "../../data/products";
import { nowIso } from "../../data/base";
import { canDeleteProduct } from "../../logic/catalog";
import { productStatusLabel, productTypeChoice } from "../../logic/labels";
import { draftErrors, draftFromProduct, effectiveSlug, emptyDraft, productFromDraft, type ProductDraft } from "../../logic/productDraft";
import { cleanSlugInput } from "../../logic/slug";
import { newId } from "../../logic/token";
import { useFeedback } from "../../ui/feedback";
import { ChoiceGroup, NumberField, Section, Switch, TextArea, TextField } from "../../ui/fields";
import { ActionBar, dangerButton, DraftNotice, FormErrors, PageHeader } from "../../ui/layout";
import { usePhotoUrl } from "../../ui/Photo";
import { useDraft } from "../../ui/useDraft";
import { StatusBadge } from "./CatalogList";
import { ColourPicker, CustomizationsEditor } from "./DetailsParts";
import { PhotosStep } from "./PhotosStep";

const steps = ["סוג", "תמונות", "פרטים", "תצוגה ופרסום"] as const;

type Form = { d: ProductDraft; step: number };

function Stepper({ step, maxReached, onGo }: { step: number; maxReached: number; onGo: (s: number) => void }) {
  return (
    <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="שלבים">
      {steps.map((label, i) => {
        const current = i === step;
        const reachable = i <= maxReached;
        return (
          <li key={label}>
            <button
              type="button"
              disabled={!reachable}
              onClick={() => onGo(i)}
              aria-current={current ? "step" : undefined}
              className={cx(
                "flex min-h-12 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-control border px-1 text-micro font-semibold leading-tight disabled:cursor-not-allowed",
                // Current: filled and underlined. Reachable: outlined. Not yet reachable: thin and quiet.
                current ? "border-fg bg-fg text-band" : reachable ? "border-line-strong text-fg hover:bg-line" : "border-line text-fg-2",
              )}
            >
              <bdi className="font-display text-body font-extrabold">{i + 1}</bdi>
              <span className={current ? "underline decoration-2 underline-offset-[0.3em]" : undefined}>{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Preview({ d }: { d: ProductDraft }) {
  const url = usePhotoUrl(d.images[0]?.path);
  const card = {
    name: d.name || "שם המוצר",
    slug: effectiveSlug(d) || "product",
    type: d.type ?? "handmade",
    images: d.images,
    price: d.priceMode === "quote" ? ({ mode: "quote" } as const) : { mode: d.priceMode, amount: d.priceAmount && d.priceAmount > 0 ? d.priceAmount : 1 },
    availability:
      d.availMode === "in_stock"
        ? ({ mode: "in_stock", qty: d.qty ?? 0 } as const)
        : d.availMode === "made_to_order"
          ? ({ mode: "made_to_order", leadDays: d.leadDays ?? 1 } as const)
          : ({ mode: "one_of_a_kind", sold: d.sold } as const),
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-fg-2">כך הכרטיס ייראה בקטלוג באתר:</p>
      <div className="w-44" data-testid="product-preview">
        <ProductCard product={card} imageSrc={url} showHeart={false} href={`/p/${card.slug}`} sizes="176px" headingLevel={3} />
      </div>
      <p className="text-small text-fg-2">
        כתובת: <bdi dir="ltr">/p/{card.slug}</bdi>
      </p>
    </div>
  );
}

export function ProductEditor({ product }: { product: Product | null }) {
  const router = useRouter();
  const fb = useFeedback();
  const { products, materials, categories } = useAdminData();
  const isNew = !product;
  const [freshId] = useState(() => newId());
  const nextSort = useMemo(() => products.reduce((m, p) => Math.max(m, p.sort), 0) + 1, [products]);
  const initial = useMemo<Form>(() => (product ? { d: draftFromProduct(product), step: 2 } : { d: emptyDraft(freshId, nextSort), step: 0 }), [product, freshId, nextSort]);
  const draft = useDraft<Form>(product ? `product:${product.id}` : "product:new", initial);
  const form = draft.value ?? initial;
  const d = form.d;
  const [showErrors, setShowErrors] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [maxReached, setMaxReached] = useState(isNew ? 0 : 3);

  const takenSlugs = useMemo(() => new Set(products.filter((p) => p.id !== d.id).map((p) => p.slug)), [products, d.id]);
  const errors = draftErrors(d, takenSlugs, false);
  const publishErrors = draftErrors(d, takenSlugs, true);

  const set = (patch: Partial<ProductDraft>) => draft.update((f) => ({ ...(f ?? form), d: { ...(f ?? form).d, ...patch } }));
  const go = (step: number) => {
    setMaxReached((m) => Math.max(m, step));
    draft.update((f) => ({ ...(f ?? form), step }));
    window.scrollTo({ top: 0 });
  };

  function stepValid(step: number): boolean {
    if (step === 0) return Boolean(d.type);
    if (step === 1) return !uploading && !errors.images;
    if (step === 2) return !errors.name && !errors.slug && !errors.price && !errors.availability && !errors.customizations;
    return true;
  }

  function next() {
    if (!stepValid(form.step)) {
      setShowErrors(true);
      setAttempt((a) => a + 1);
      fb.toast(form.step === 1 && uploading ? "מחכים שההעלאה תסתיים" : "יש מה להשלים בשלב הזה", "err");
      return;
    }
    setShowErrors(false);
    go(form.step + 1);
  }

  async function save(status: ProductStatus) {
    const errs = status === "published" ? publishErrors : errors;
    if (uploading) return fb.toast("מחכים שההעלאה תסתיים", "info");
    if (Object.keys(errs).length) {
      setShowErrors(true);
      setAttempt((a) => a + 1);
      fb.toast(Object.values(errs)[0]!, "err");
      return;
    }
    setSaving(true);
    try {
      const p = productFromDraft(d, status, nowIso());
      const result = await saveProduct(p, product);
      draft.clear();
      fb.saved(result, status === "published" ? "המוצר פורסם באתר" : status === "hidden" ? "המוצר הוסתר" : "נשמר כטיוטה");
      router.replace(`/admin/catalog/${p.id}`);
    } catch (e) {
      fb.failed(e);
    } finally {
      setSaving(false);
    }
  }

  async function duplicate() {
    if (!product) return;
    try {
      const { id, result } = await duplicateProduct(product, new Set(products.map((p) => p.slug)));
      fb.saved(result, "נוצר עותק כטיוטה");
      router.push(`/admin/catalog/${id}`);
    } catch (e) {
      fb.failed(e);
    }
  }

  async function remove() {
    if (!product || !canDeleteProduct(product)) return;
    const ok = await fb.confirm({
      title: `למחוק את ״${product.name}״?`,
      body: "המוצר יימחק מהקטלוג ואי אפשר יהיה לשחזר אותו. פניות והזמנות שכבר התקבלו עליו יישארו, עם שם המוצר.",
      confirm: "למחוק את המוצר",
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      // The live list drops the product at once; go to the catalog without waiting for the server's answer.
      const pending = deleteProduct(product);
      draft.clear();
      router.replace("/admin/catalog");
      fb.saved(await pending, "המוצר נמחק");
    } catch (e) {
      fb.failed(e);
      setDeleting(false);
    }
  }

  const err = (k: keyof typeof errors) => (showErrors ? errors[k] : undefined);
  /** The details step has several fields: its errors are also listed at the top, linked to the fields. */
  const slugError = showErrors || takenSlugs.has(effectiveSlug(d)) ? errors.slug : undefined;
  const summary = [
    ...(err("name") ? [{ fieldId: "pe-name", message: err("name")! }] : []),
    ...(slugError ? [{ fieldId: "pe-slug", message: slugError }] : []),
    ...(err("price") ? [{ fieldId: "pe-price", message: err("price")! }] : []),
    ...(err("availability") ? [{ fieldId: "pe-availability", message: err("availability")! }] : []),
    ...(err("customizations") ? [{ fieldId: "pe-customizations", message: err("customizations")! }] : []),
  ];

  return (
    <>
      <PageHeader
        title={isNew ? "מוצר חדש" : d.name || "עריכת מוצר"}
        back={{ href: "/admin/catalog", label: "לקטלוג" }}
        action={product ? <StatusBadge status={product.status} /> : undefined}
      />
      {draft.restored ? <DraftNotice onDiscard={() => draft.discard(initial)} /> : null}
      <Stepper step={form.step} maxReached={maxReached} onGo={go} />

      {form.step === 0 ? (
        <Section title="מה המוצר?">
          <ChoiceGroup
            legend="סוג המוצר"
            columns={1}
            value={d.type ?? undefined}
            onChange={(type) => set({ type })}
            options={(Object.keys(productTypeChoice) as Array<keyof typeof productTypeChoice>).map((k) => ({
              value: k,
              label: k === "printful" ? <bdi>Printful</bdi> : productTypeChoice[k].title,
              hint: productTypeChoice[k].hint,
            }))}
          />
          {showErrors && errors.type ? <FieldError>{errors.type}</FieldError> : null}
        </Section>
      ) : null}

      {form.step === 1 ? (
        <Section title="תמונות">
          <PhotosStep productId={d.id} images={d.images} showErrors={showErrors} onBusyChange={setUploading} onChange={(fn) => draft.update((f) => ({ ...(f ?? form), d: { ...(f ?? form).d, images: fn((f ?? form).d.images) } }))} />
        </Section>
      ) : null}

      {form.step === 2 ? (
        <div className="flex flex-col gap-8">
          <FormErrors attempt={attempt} errors={summary} />
          {/* STEP 3 SLOT (docs/05 section 5.2, idea #19): suggested name, description, tags and alt text
              from the photos. Later phase; it fills the fields below for Tamara to correct. */}
          <p className="border-s border-line-strong ps-3 text-small text-fg-2" data-slot="ai-suggestions">
            בהמשך: הצעה אוטומטית לשם, לתיאור ולטקסט החלופי לפי התמונות.
          </p>
          <Section title="שם ותיאור">
            <TextField id="pe-name" label="שם המוצר" value={d.name} maxLength={80} required onChange={(e) => set({ name: e.target.value })} error={err("name")} />
            <TextField
              id="pe-slug"
              label="כתובת באתר"
              ltr
              value={effectiveSlug(d)}
              onChange={(e) => set({ slug: cleanSlugInput(e.target.value), slugEdited: true })}
              hint={d.slugEdited ? "אותיות לטיניות קטנות, ספרות ומקפים" : "נוצרת לבד מהשם. אפשר לשנות."}
              error={slugError}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            <TextArea label="תיאור" value={d.description} maxLength={600} onChange={(e) => set({ description: e.target.value })} hint={`${d.description.length}/600`} />
          </Section>

          <Section title="מחיר">
            <ChoiceGroup
              legend="איך מציגים את המחיר"
              columns={3}
              value={d.priceMode}
              onChange={(priceMode) => set({ priceMode })}
              options={[
                { value: "fixed", label: "מחיר קבוע" },
                { value: "from", label: "החל מ־" },
                { value: "quote", label: "לפי התאמה" },
              ]}
            />
            {d.priceMode !== "quote" ? <NumberField id="pe-price" label="מחיר כולל מע״מ" suffix="₪" value={d.priceAmount} onValueChange={(priceAmount) => set({ priceAmount })} error={err("price")} /> : null}
          </Section>

          <Section title="זמינות">
            <ChoiceGroup
              legend="מצב"
              columns={3}
              value={d.availMode}
              onChange={(availMode) => set({ availMode })}
              options={[
                { value: "in_stock", label: "במלאי" },
                { value: "made_to_order", label: "לפי הזמנה" },
                { value: "one_of_a_kind", label: "פריט יחיד" },
              ]}
            />
            {d.availMode === "in_stock" ? <NumberField id="pe-availability" label="כמה יש במלאי" value={d.qty} onValueChange={(qty) => set({ qty: qty === undefined ? undefined : Math.round(qty) })} error={err("availability")} /> : null}
            {d.availMode === "made_to_order" ? (
              <NumberField id="pe-availability" label="זמן הכנה" suffix="ימי עבודה" value={d.leadDays} onValueChange={(leadDays) => set({ leadDays: leadDays === undefined ? undefined : Math.round(leadDays) })} error={err("availability")} />
            ) : null}
            {d.availMode === "one_of_a_kind" ? <Switch label="נמכר" checked={d.sold} onChange={(sold) => set({ sold })} /> : null}
          </Section>

          <Section title="מה כלול ומאיזה חומר">
            <TextField label="מה כלול" value={d.includes} maxLength={200} onChange={(e) => set({ includes: e.target.value })} placeholder="למשל: 4 תחתיות" />
            <TextField label="חומר" value={d.material} maxLength={120} onChange={(e) => set({ material: e.target.value })} placeholder="למשל: אפוקסי" />
            <TextField label="מידות" value={d.dimensions} maxLength={120} onChange={(e) => set({ dimensions: e.target.value })} placeholder="למשל: קוטר 30 ס״מ" />
            <TextArea label="הוראות טיפול" value={d.care} maxLength={400} rows={2} onChange={(e) => set({ care: e.target.value })} />
            {d.type === "printful" ? <TextField label="מזהה המוצר ב־Printful" ltr value={d.printfulId} onChange={(e) => set({ printfulId: e.target.value })} /> : null}
          </Section>

          <Section title="גוונים והתאמות" id="pe-customizations-title">
            <ColourPicker materials={materials} value={d.materialIds} onChange={(materialIds) => set({ materialIds })} />
            <CustomizationsEditor value={d.customizations} onChange={(customizations) => set({ customizations })} />
            {showErrors && errors.customizations ? (
              <div id="pe-customizations" tabIndex={-1}>
                <FieldError>{errors.customizations}</FieldError>
              </div>
            ) : null}
          </Section>

          <Section
            title="קטגוריות"
            aside={
              categories.length ? (
                <Button href={`/admin/categories?product=${product ? product.id : "new"}`} variant="ghost">
                  ניהול הקטגוריות
                </Button>
              ) : undefined
            }
          >
            {categories.length ? (
              <div className="flex flex-wrap gap-3" role="group" aria-label="קטגוריות">
                {categories.map((c) => {
                  const on = d.categoryIds.includes(c.id);
                  return (
                    <Chip key={c.id} selected={on} onClick={() => set({ categoryIds: on ? d.categoryIds.filter((x) => x !== c.id) : [...d.categoryIds, c.id] })}>
                      {c.name}
                    </Chip>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-2">
                <p className="text-fg-2">עוד אין קטגוריות. בלעדיהן המוצר מופיע רק בעמוד ״כל העבודות״.</p>
                <Button href={`/admin/categories?new=1&product=${product ? product.id : "new"}`} variant="secondary" size="sm">
                  להוסיף קטגוריה
                </Button>
              </div>
            )}
            <Switch label="להציג בעמוד הבית" checked={d.featured} onChange={(featured) => set({ featured })} />
          </Section>
        </div>
      ) : null}

      {form.step === 3 ? (
        <Section title="תצוגה מקדימה">
          <Preview d={d} />
          {publishErrors.photos ? <p className="text-center text-fg-2">{publishErrors.photos}</p> : null}
          {Object.entries(errors).length ? (
            <Notice tone="error" title="לפני הפרסום צריך להשלים">
              <ul className="flex flex-col gap-1">
                {Object.values(errors).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
          {product ? (
            <p className="text-center text-small text-fg-2">
              עכשיו: {productStatusLabel[product.status]}
            </p>
          ) : null}
        </Section>
      ) : null}

      <ActionBar>
        {/* On the last step the stepper above is the way back, so both save buttons fit at 360px. */}
        {form.step > 0 && form.step < 3 ? (
          <Button variant="secondary" size="sm" onClick={() => go(form.step - 1)}>
            הקודם
          </Button>
        ) : null}
        {form.step < 3 ? (
          <Button size="sm" className="flex-1" onClick={next}>
            הבא
          </Button>
        ) : (
          <>
            {product?.status === "published" ? (
              <Button size="sm" variant="secondary" className="flex-1" disabled={saving} onClick={() => save("hidden")}>
                להסתיר
              </Button>
            ) : (
              <Button size="sm" variant="secondary" className="flex-1" disabled={saving} onClick={() => save(product?.status === "hidden" ? "hidden" : "draft")}>
                {product?.status === "hidden" ? "לשמור מוסתר" : "שמירה כטיוטה"}
              </Button>
            )}
            <Button size="sm" className="flex-1" disabled={saving} onClick={() => save("published")}>
              {product?.status === "published" ? "לשמור" : "לפרסם באתר"}
            </Button>
          </>
        )}
      </ActionBar>

      {product ? (
        <div className="mt-8 flex flex-col items-start gap-3">
          <Button variant="secondary" size="sm" onClick={duplicate}>
            לשכפל את המוצר
          </Button>
          {product.status === "published" ? (
            <Button href={`/p/${product.slug}`} variant="ghost" target="_blank" rel="noopener">
              לראות באתר
            </Button>
          ) : null}
          <div className="mt-4 flex w-full flex-col items-start gap-2 border-t border-line pt-6">
            {canDeleteProduct(product) ? (
              <Button variant="secondary" size="sm" className={dangerButton} disabled={deleting} onClick={remove} data-testid="delete-product">
                מחיקת המוצר
              </Button>
            ) : (
              <p className="text-small text-fg-2" data-testid="delete-product-hint">
                כדי למחוק את המוצר, קודם מסתירים אותו מהאתר (בשלב ״תצוגה ופרסום״).
              </p>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
