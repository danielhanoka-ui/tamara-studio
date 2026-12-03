import { useId } from "react";
import { cx } from "@/components/ui/cx";
import { Field, FieldError, TextArea, TextInput, type TextInputProps } from "@/components/ui/Field";
import { CheckIcon } from "@/components/ui/icons";

/**
 * Form fields for the request flows, built on the design-system `Field` (docs/design/00 section 6.13): visible label,
 * optional hint, 50px controls on raised paper, 2px radius, errors beside the field. No ornament around any of them.
 */

/** A text input in a box of a given width, with an optional prefix ("₪"). Takes the id and aria props from `Field`. */
function BoxedInput({ box, prefix, className, ...rest }: TextInputProps & { box: string; prefix?: string }) {
  return (
    <div className={cx("relative max-w-full", box)}>
      {prefix ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-4 flex items-center text-fg-2">
          {prefix}
        </span>
      ) : null}
      <TextInput {...rest} className={cx(prefix && "ps-9", className)} />
    </div>
  );
}

export function NumberInput({ label, value, onChange, required, hint, min = 1, max = 1000, prefix, error }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; hint?: string; min?: number; max?: number; prefix?: string; error?: string }) {
  return (
    <Field label={label} hint={hint} optional={!required} error={error}>
      <BoxedInput box="w-40" prefix={prefix} type="number" inputMode="numeric" min={min} max={max} required={required} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function DateInput({ label, value, onChange, hint, min }: { label: string; value: string; onChange: (v: string) => void; hint?: string; min?: string }) {
  return (
    <Field label={label} hint={hint} optional>
      <BoxedInput box="w-56" type="date" min={min} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function NoteInput({ label, value, onChange, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  return (
    <Field label={label} hint={hint} optional>
      <TextArea maxLength={1000} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

/**
 * A set of choices as rectangular outlined labels (native radio inputs, so arrow keys and forms work as usual). The
 * chosen one is filled and carries a check mark, so the state is not told by colour alone.
 */
export function PillRadios({ legend, name, options, value, onChange, error }: { legend: string; name: string; options: readonly string[]; value: string; onChange: (v: string) => void; error?: string }) {
  const errId = useId();
  return (
    <fieldset aria-describedby={error ? errId : undefined}>
      <legend className={cx("mb-3 text-small font-medium", error ? "text-error" : "text-fg")}>{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((o) => (
          <label key={o} className="relative">
            <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="peer sr-only" />
            <span
              className={cx(
                "inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control border px-5 text-body font-semibold",
                "peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-3 peer-focus-visible:outline-focus",
                value === o ? "border-fg bg-fg text-band" : "border-field bg-raised text-ink hover:border-ink",
              )}
            >
              {value === o ? <CheckIcon size={16} className="shrink-0" /> : null}
              {o}
            </span>
          </label>
        ))}
      </div>
      {error ? <FieldError id={errId} className="mt-2">{error}</FieldError> : null}
    </fieldset>
  );
}

/** Today in Israel, YYYY-MM-DD, for the `min` of date fields. */
export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
