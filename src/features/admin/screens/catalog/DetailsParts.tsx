"use client";

import type { Customization, Material } from "@/core/schemas";
import { Button, ColorDrop, cx } from "@/components/ui";
import { ChoiceGroup, NumberField, Switch, TextField } from "../../ui/fields";
import { PlusIcon, TrashIcon } from "../../ui/icons";
import { useFeedback } from "../../ui/feedback";

/** Colours from the materials board, several at once. Unavailable ones can be chosen but are marked. */
export function ColourPicker({ materials, value, onChange }: { materials: Material[]; value: string[]; onChange: (ids: string[]) => void }) {
  const all = materials.map((m) => m.id);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-small font-medium">גוונים מהלוח</legend>
      {materials.length === 0 ? (
        <p className="text-fg-2">לוח הגוונים ריק. אפשר להוסיף גוונים במסך ״לוח הגוונים״.</p>
      ) : (
        <>
          <div className="flex gap-3">
            <Button variant="secondary" size="sm" onClick={() => onChange(all)}>
              לבחור הכל
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onChange([])}>
              לנקות
            </Button>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {materials.map((m) => {
              const on = value.includes(m.id);
              return (
                <li key={m.id}>
                  <label
                    className={cx(
                      "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border p-2 text-center has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
                      on ? "border-fg border-2" : "border-line",
                    )}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])} />
                    <span className="relative">
                      <ColorDrop color={m.color} kind={m.kind} size={36} selected={on} />
                    </span>
                    <span className="text-small leading-tight">{m.name}</span>
                    {!m.available ? <span className="text-micro text-fg-2">לא זמין</span> : null}
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </fieldset>
  );
}

const typeOptions: { value: Customization["type"]; label: string }[] = [
  { value: "color", label: "גוון" },
  { value: "text", label: "טקסט" },
  { value: "choice", label: "בחירה" },
  { value: "number", label: "מספר" },
  { value: "image", label: "תמונה" },
];

/** What a customer may choose or write, each with an optional surcharge. */
export function CustomizationsEditor({ value, onChange }: { value: Customization[]; onChange: (v: Customization[]) => void }) {
  const fb = useFeedback();
  const set = (i: number, patch: Partial<Customization>) => onChange(value.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-small font-medium">התאמות אישיות</p>
      {value.length === 0 ? <p className="text-fg-2">אין התאמות. למשל: גוון, הקדשה, שם משפחה.</p> : null}
      <ul className="flex flex-col border-t border-line">
        {value.map((c, i) => (
          <li key={i} className="flex flex-col gap-4 border-b border-line px-1 py-5">
            <div className="flex items-end gap-2">
              <TextField
                className="flex-1"
                label="שם ההתאמה"
                value={c.label}
                maxLength={40}
                onChange={(e) => set(i, { label: e.target.value, key: e.target.value.trim().slice(0, 40) || `option-${i + 1}` })}
              />
              <button
                type="button"
                className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-control text-error hover:bg-line"
                onClick={async () => {
                  if (await fb.confirm({ title: `להסיר את ״${c.label || "ההתאמה"}״?`, confirm: "להסיר", danger: true })) onChange(value.filter((_, j) => j !== i));
                }}
              >
                <TrashIcon size={20} />
                <span className="sr-only">להסיר התאמה</span>
              </button>
            </div>
            <ChoiceGroup legend="סוג" options={typeOptions} value={c.type} onChange={(type) => set(i, { type })} />
            {c.type === "choice" ? (
              <TextField
                label="אפשרויות, מופרדות בפסיק"
                defaultValue={(c.options ?? []).join(", ")}
                onBlur={(e) => set(i, { options: e.target.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean).slice(0, 30) })}
              />
            ) : null}
            {c.type === "text" ? <NumberField label="אורך מרבי (תווים)" value={c.maxLength} onValueChange={(maxLength) => set(i, { maxLength: maxLength ? Math.min(200, Math.round(maxLength)) : undefined })} /> : null}
            <NumberField label="תוספת מחיר" suffix="₪" value={c.priceDelta} onValueChange={(priceDelta) => set(i, { priceDelta })} />
            <Switch label="חובה לבחור" checked={c.required} onChange={(required) => set(i, { required })} />
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        size="sm"
        icon={<PlusIcon size={20} />}
        onClick={() => onChange([...value, { key: `option-${value.length + 1}`, label: "", type: "text", required: false }])}
        className="self-start"
      >
        להוסיף התאמה
      </Button>
    </div>
  );
}
