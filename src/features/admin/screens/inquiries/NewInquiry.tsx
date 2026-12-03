"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, FieldError } from "@/components/ui";
import { normalizePhone } from "@/core/phone";
import { createManualInquiry } from "../../data/inquiries";
import { useAdminData } from "../../data/live";
import { useFeedback } from "../../ui/feedback";
import { NumberField, Section, TextArea, TextField, inputClass } from "../../ui/fields";
import { PlusIcon, TrashIcon } from "../../ui/icons";
import { ActionBar, DraftNotice, FormErrors, PageHeader, Ready } from "../../ui/layout";
import { useDraft } from "../../ui/useDraft";

type Item = { name: string; qty?: number };
type Form = { name: string; phone: string; items: Item[]; note: string; targetDate: string };
const empty: Form = { name: "", phone: "", items: [{ name: "", qty: 1 }], note: "", targetDate: "" };

/** "פנייה חדשה מוואטסאפ": a customer wrote to Tamara directly; she copies the gist in, in under a minute. */
function NewForm() {
  const router = useRouter();
  const fb = useFeedback();
  const { products, inquiries } = useAdminData();
  const draft = useDraft<Form>("inquiry:new", empty);
  const f = draft.value ?? empty;
  const set = (patch: Partial<Form>) => draft.update((v) => ({ ...(v ?? f), ...patch }));
  const [showErrors, setShowErrors] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const names = useMemo(() => products.filter((p) => p.status !== "draft").map((p) => p.name), [products]);

  const items = f.items.filter((i) => i.name.trim());
  const errors = {
    name: f.name.trim() ? undefined : "צריך שם",
    phone: normalizePhone(f.phone) ? undefined : "מספר הטלפון לא נראה תקין",
    items: items.length ? undefined : "מה ביקשו? לפחות פריט אחד",
  };

  async function submit() {
    if (errors.name || errors.phone || errors.items) {
      setShowErrors(true);
      setAttempt((a) => a + 1);
      fb.toast("יש מה להשלים", "err");
      return;
    }
    setBusy(true);
    try {
      const { id, result } = await createManualInquiry(
        {
          name: f.name,
          phone: f.phone,
          note: f.note,
          targetDate: f.targetDate || undefined,
          items: items.map((i) => {
            const p = products.find((x) => x.name === i.name.trim());
            return { productId: p?.id, productSlug: p?.slug, productName: i.name.trim().slice(0, 80), qty: Math.max(1, Math.round(i.qty ?? 1)) };
          }),
        },
        new Set(inquiries.map((i) => i.code)),
      );
      draft.clear();
      fb.saved(result, "הפנייה נשמרה");
      router.replace(`/admin/inquiries/${id}`);
    } catch (e) {
      fb.failed(e);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="פנייה חדשה מוואטסאפ" back={{ href: "/admin/inquiries", label: "לפניות" }} />
      {draft.restored ? <DraftNotice onDiscard={() => draft.discard(empty)} /> : null}
      <FormErrors
        attempt={attempt}
        errors={[
          ...(errors.name ? [{ fieldId: "new-name", message: errors.name }] : []),
          ...(errors.phone ? [{ fieldId: "new-phone", message: errors.phone }] : []),
          ...(errors.items ? [{ fieldId: "item-0", message: errors.items }] : []),
        ]}
      />
      <div className="flex flex-col gap-8">
        <Section title="מי פנה">
          <TextField id="new-name" label="שם הלקוח" value={f.name} maxLength={80} autoComplete="off" onChange={(e) => set({ name: e.target.value })} error={showErrors ? errors.name : undefined} />
          <TextField id="new-phone" label="טלפון" type="tel" inputMode="tel" ltr value={f.phone} onChange={(e) => set({ phone: e.target.value })} error={showErrors ? errors.phone : undefined} hint="אפשר להדביק כמו שמופיע בוואטסאפ" />
        </Section>
        <Section title="מה ביקשו">
          <datalist id="product-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <ul className="flex flex-col gap-4">
            {f.items.map((it, i) => (
              <li key={i} className="flex items-end gap-2">
                <div className="flex flex-1 flex-col gap-2">
                  <label htmlFor={`item-${i}`} className={`text-small font-medium ${showErrors && errors.items && i === 0 ? "text-error" : "text-fg"}`}>
                    פריט {f.items.length > 1 ? <bdi>{i + 1}</bdi> : null}
                  </label>
                  <input
                    id={`item-${i}`}
                    list="product-names"
                    value={it.name}
                    maxLength={80}
                    onChange={(e) => set({ items: f.items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                    aria-invalid={showErrors && errors.items && i === 0 ? true : undefined}
                    className={inputClass}
                    placeholder="שם המוצר או תיאור קצר"
                  />
                </div>
                <NumberField label="כמות" className="w-20" value={it.qty} onValueChange={(qty) => set({ items: f.items.map((x, j) => (j === i ? { ...x, qty } : x)) })} />
                {f.items.length > 1 ? (
                  <button type="button" className="inline-flex size-12 cursor-pointer items-center justify-center rounded-control text-error hover:bg-line" onClick={() => set({ items: f.items.filter((_, j) => j !== i) })}>
                    <TrashIcon size={20} />
                    <span className="sr-only">להסיר פריט</span>
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {showErrors && errors.items ? <FieldError>{errors.items}</FieldError> : null}
          <Button variant="secondary" size="sm" icon={<PlusIcon size={20} />} onClick={() => set({ items: [...f.items, { name: "", qty: 1 }] })} className="self-start">
            עוד פריט
          </Button>
          <TextArea label="הערה" value={f.note} maxLength={1000} onChange={(e) => set({ note: e.target.value })} placeholder="גוון, הקדשה, תקציב…" />
          <TextField label="מתי צריך" type="date" ltr value={f.targetDate} onChange={(e) => set({ targetDate: e.target.value })} hint="לא חובה" />
        </Section>
      </div>
      <ActionBar>
        <Button className="flex-1" disabled={busy} onClick={submit}>
          לשמור פנייה
        </Button>
      </ActionBar>
    </>
  );
}

export function NewInquiry() {
  return (
    <Ready>
      <NewForm />
    </Ready>
  );
}
