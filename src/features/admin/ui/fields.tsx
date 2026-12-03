"use client";

/**
 * Form controls for the admin: visible labels, 48px targets, errors in text next to the field, numbers and
 * Latin values left-to-right. Built on native inputs so the phone's own keyboards and pickers appear.
 */
import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cx, CheckIcon, fieldControlClasses, FieldError } from "@/components/ui";

export const inputClass = cx(fieldControlClasses, "block min-h-[var(--control-h)] py-2");

type FieldShell = { label: ReactNode; hint?: ReactNode; error?: string | null; className?: string };

function Shell({ id, label, hint, error, className, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <label htmlFor={id} className={cx("text-small font-medium", error ? "text-error" : "text-fg")}>
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-small leading-snug text-fg-2">
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  );
}

function describedBy(id: string, hint: unknown, error: unknown) {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

export type TextFieldProps = FieldShell & Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & { ltr?: boolean };

export function TextField({ label, hint, error, className, ltr, id: given, ...input }: TextFieldProps) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <input
        id={id}
        dir={ltr ? "ltr" : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cx(inputClass, ltr && "text-end")}
        {...input}
      />
    </Shell>
  );
}

export type TextAreaProps = FieldShell & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">;

export function TextArea({ label, hint, error, className, id: given, rows = 3, ...rest }: TextAreaProps) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cx(inputClass, "min-h-28 leading-normal")}
        {...rest}
      />
    </Shell>
  );
}

/** Whole numbers or amounts in shekels. Empty input is `undefined`, not 0. */
export function NumberField({
  value,
  onValueChange,
  suffix,
  ...rest
}: Omit<TextFieldProps, "value" | "onChange" | "type"> & { value: number | undefined; onValueChange: (v: number | undefined) => void; suffix?: string }) {
  const auto = useId();
  const id = rest.id ?? auto;
  return (
    <Shell id={id} label={rest.label} hint={rest.hint} error={rest.error} className={rest.className}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          value={value === undefined || Number.isNaN(value) ? "" : String(value)}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^\d.]/g, "");
            onValueChange(raw === "" ? undefined : Number(raw));
          }}
          aria-invalid={rest.error ? true : undefined}
          aria-describedby={describedBy(id, rest.hint, rest.error)}
          placeholder={rest.placeholder}
          required={rest.required}
          disabled={rest.disabled}
          className={cx(inputClass, "max-w-40 text-end")}
        />
        {suffix ? <span className="text-fg-2">{suffix}</span> : null}
      </div>
    </Shell>
  );
}

export type Choice<T extends string> = { value: T; label: ReactNode; hint?: ReactNode };

/**
 * One choice out of a few, as rectangular labels (a radio group). Better than a dropdown with one thumb: every
 * option is visible and one tap away.
 */
export function ChoiceGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
  columns,
  className,
  name,
}: {
  legend: ReactNode;
  options: Choice<T>[];
  value: T | undefined;
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3;
  className?: string;
  name?: string;
}) {
  const auto = useId();
  const group = name ?? auto;
  return (
    <fieldset className={cx("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-small font-medium text-fg">{legend}</legend>
      <div className={cx("gap-2", columns === 1 ? "grid grid-cols-1" : columns === 3 ? "grid grid-cols-3" : columns === 2 ? "grid grid-cols-2" : "flex flex-wrap")}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={cx(
                "relative flex min-h-12 cursor-pointer items-center gap-2 rounded-control border px-3 py-2 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus",
                checked ? "border-fg bg-fg text-band" : "border-field bg-raised text-ink hover:border-ink",
              )}
            >
              <input type="radio" name={group} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              {checked ? <CheckIcon size={18} className="shrink-0" /> : null}
              <span className="flex flex-col">
                <span className="font-semibold leading-tight">{o.label}</span>
                {o.hint ? <span className={cx("text-small leading-snug", checked ? "text-band" : "text-fg-2")}>{o.hint}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** An on/off switch with its label on the same row. */
export function Switch({
  label,
  hint,
  checked,
  onChange,
  disabled,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("flex min-h-12 items-center justify-between gap-3", className)}>
      <label htmlFor={id} className="flex flex-col">
        <span className="font-semibold">{label}</span>
        {hint ? <span className="text-small leading-snug text-fg-2">{hint}</span> : null}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-control border-[1.5px] disabled:cursor-not-allowed disabled:opacity-50",
          "before:absolute before:-inset-2 before:content-['']",
          checked ? "border-fg bg-fg" : "border-field bg-raised",
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            "inline-flex size-6 items-center justify-center rounded-control",
            // The admin is always right-to-left: "on" slides the knob to the left end.
            checked ? "-translate-x-6.5 bg-band text-fg" : "-translate-x-0.5 bg-fg text-band",
          )}
        >
          {checked ? <CheckIcon size={14} /> : null}
        </span>
      </button>
    </div>
  );
}

/** A titled block in a long form. */
export function Section({ title, children, className, id, aside }: { title: ReactNode; children: ReactNode; className?: string; id?: string; aside?: ReactNode }) {
  const auto = useId();
  const hid = id ?? auto;
  return (
    <section aria-labelledby={hid} className={cx("flex flex-col gap-4 border-t border-line-strong pt-6", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={hid} className="font-display text-subtitle leading-[1.25] font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
