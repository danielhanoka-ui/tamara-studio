"use client";

import { useState, type FormEvent } from "react";
import {
  Button,
  ColorDrop,
  ColorDropGroup,
  DedicationField,
  ErrorSummary,
  Field,
  FilterChips,
  HeartToggle,
  ProductCard,
  QrDialog,
  Select,
  StickyBar,
  TextArea,
  TextInput,
  type DedicationFont,
} from "@/components/ui";
import { sampleMaterials, sampleProducts } from "./sample";

const waUrl = "https://wa.me/972526595978?text=%D7%94%D7%99%D7%99%20%D7%AA%D7%9E%D7%A8%D7%94%0Ahttps%3A%2F%2Ftamara-design.biz%2Fi%2FTM-4K7Q";

export function ColorDemo() {
  const [id, setId] = useState<string | null>("sea-blue");
  const chosen = sampleMaterials.find((m) => m.id === id);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-5 border-y border-line py-4">
        <ColorDrop color={chosen?.color ?? "transparent"} kind={chosen?.kind} size={88} pour />
        <p className="text-small text-fg-2">
          טיפה גדולה לתצוגה. מתחלפת מיד, בלי אנימציה.
          <span className="block text-body font-semibold text-fg">{chosen?.name ?? "עוד לא נבחר גוון"}</span>
        </p>
      </div>
      <ColorDropGroup label="גוון" materials={sampleMaterials} value={id} onValueChange={(v) => setId(v)} name="color" required />
      <ColorDropGroup label="גוון לשוליים" materials={sampleMaterials.slice(0, 4)} defaultValue={null} error="צריך לבחור גוון" />
    </div>
  );
}

const fonts: Array<{ id: DedicationFont; label: string }> = [
  { id: "display", label: "קלאסי" },
  { id: "hand", label: "אישי" },
  { id: "body", label: "נקי" },
];

export function DedicationDemo() {
  const [font, setFont] = useState<DedicationFont>("display");
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <FilterChips label="גופן ההקדשה" options={fonts.map((f) => ({ value: f.id, label: f.label }))} value={[font]} multiple={false} onValueChange={(v) => v[0] && setFont(v[0] as DedicationFont)} />
        <DedicationField label="הקדשה" hint="מופיעה על המגש באותיות זהב" maxLength={24} defaultValue="משפחת כהן" previewFont={font} name="dedication" />
      </div>
      <DedicationField label="שם משפחה" required maxLength={12} defaultValue="לוי־בן דוד" previewFont={null} error="השם ארוך מדי לפמוט. אפשר לקצר" />
    </div>
  );
}

type FormErrors = Partial<Record<"demo-name" | "demo-phone" | "demo-kind", string>>;

/** A small working form: submit with empty fields to see the summary; each error clears as its field is fixed. */
export function FieldsDemo() {
  const [values, setValues] = useState({ name: "", phone: "", email: "", kind: "", note: "" });
  const [errors, setErrors] = useState<FormErrors>({});
  const [tried, setTried] = useState(false);

  function validate(v: typeof values): FormErrors {
    const e: FormErrors = {};
    if (!v.name.trim()) e["demo-name"] = "צריך לכתוב שם";
    if (!/^0\d{8,9}$/.test(v.phone.replace(/[\s-]/g, ""))) e["demo-phone"] = "מספר טלפון בן 9 או 10 ספרות, שמתחיל ב־0";
    if (!v.kind) e["demo-kind"] = "צריך לבחור סוג פריט";
    return e;
  }
  function update(key: keyof typeof values, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    // Errors clear as soon as a field becomes valid; new ones appear only after a submit.
    if (tried) setErrors(validate(next));
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    setErrors(validate(values));
  }
  const list = Object.entries(errors).map(([fieldId, message]) => ({ fieldId, message }));

  return (
    <form noValidate onSubmit={submit} className="flex max-w-[var(--container-narrow)] flex-col gap-6">
      {tried && list.length > 0 ? <ErrorSummary errors={list} headingLevel={3} /> : null}
      <Field label="שם" id="demo-name" error={errors["demo-name"]}>
        <TextInput name="name" autoComplete="name" value={values.name} onChange={(e) => update("name", e.target.value)} />
      </Field>
      <Field label="טלפון" id="demo-phone" hint="לוואטסאפ. אחזור רק בנושא הפנייה" error={errors["demo-phone"]}>
        <TextInput type="tel" name="phone" autoComplete="tel" inputMode="tel" value={values.phone} onChange={(e) => update("phone", e.target.value)} />
      </Field>
      <Field label="אימייל" id="demo-email" optional>
        <TextInput type="email" name="email" autoComplete="email" value={values.email} onChange={(e) => update("email", e.target.value)} />
      </Field>
      <Field label="סוג הפריט" id="demo-kind" error={errors["demo-kind"]}>
        <Select name="kind" value={values.kind} onChange={(e) => update("kind", e.target.value)}>
          <option value="">לבחור</option>
          <option value="tray">מגש</option>
          <option value="coasters">תחתיות</option>
          <option value="judaica">יודאיקה</option>
        </Select>
      </Field>
      <Field label="כמה מילים על מה שתרצו" id="demo-note" optional>
        <TextArea name="note" value={values.note} onChange={(e) => update("note", e.target.value)} />
      </Field>
      <Field label="קוד פנייה" id="demo-code" optional hint="מופיע בהודעת הוואטסאפ, למשל TM-4K7Q">
        <TextInput name="code" ltr autoComplete="off" />
      </Field>
      <div>
        <Button type="submit">לשלוח לבדיקה</Button>
      </div>
    </form>
  );
}

export function FilterDemo() {
  return (
    <FilterChips
      label="סינון הקטלוג"
      bleed
      defaultValue={["ready"]}
      options={[
        { value: "ready", label: "מוכן למסירה", count: 4 },
        { value: "trays", label: "מגשים", count: 6 },
        { value: "coasters", label: "תחתיות", count: 3 },
        { value: "epoxy", label: "אפוקסי" },
        { value: "plaster", label: "גבס" },
        { value: "judaica", label: "יודאיקה" },
        { value: "blue", label: "גווני כחול" },
      ]}
    />
  );
}

export function CardsDemo() {
  const [saved, setSaved] = useState<Record<string, boolean>>({ coasters: true });
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3">
      {sampleProducts.map((p, i) => (
        <li key={p.id}>
          <ProductCard
            product={p}
            href="#cards"
            preload={i < 2}
            lean={i % 2 === 0 ? "start" : "end"}
            saved={!!saved[p.id]}
            onSavedChange={(s) => setSaved((x) => ({ ...x, [p.id]: s }))}
          />
        </li>
      ))}
    </ul>
  );
}

export function QrDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        לפתוח את חלון ה־QR
      </Button>
      <QrDialog open={open} onOpenChange={setOpen} url={waUrl} webHref={waUrl}>
        <p className="text-small text-fg-2">
          קוד הפנייה: <bdi className="font-semibold text-fg">TM-4K7Q</bdi>
        </p>
      </QrDialog>
    </>
  );
}

export function StickyDemo() {
  return (
    <StickyBar label="פעולות מוצר" note="בלי התחייבות. עונה אישית, בדרך כלל תוך שעתיים">
      <Button variant="whatsapp" href="#sticky" className="flex-1" external />
      <HeartToggle appearance="plain" label="לשמור ברשימה: מגש אפוקסי עגול" />
    </StickyBar>
  );
}
