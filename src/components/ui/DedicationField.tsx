"use client";

import { useId, useState } from "react";
import { cx } from "./cx";
import { FieldError, fieldControlClasses } from "./Field";

export type DedicationFont = "display" | "body" | "hand";

/* "hand" was the handwriting font, which is retired: a personal line is now the display serif at regular weight. */
const fontClass: Record<DedicationFont, string> = {
  display: "font-display font-bold",
  body: "font-body",
  hand: "font-display font-normal",
};

export type DedicationFieldProps = {
  /** Visible label, e.g. "הקדשה" or "שם משפחה". */
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** From `Customization.maxLength`. */
  maxLength?: number;
  name?: string;
  required?: boolean;
  /** Short help under the label, e.g. "יופיע על המגש באותיות זהב". */
  hint?: string;
  /** Error text, shown next to the field and announced. */
  error?: string;
  placeholder?: string;
  /** Font of the live preview, as it would be poured or engraved. Set to `null` to hide the preview. */
  previewFont?: DedicationFont | null;
  /** Caption above the preview. */
  previewLabel?: string;
  className?: string;
};

/**
 * Text input for a dedication or name: visible label, live character counter, and a preview of the text in the
 * chosen font. The counter is announced politely only when few characters remain, so typing stays quiet.
 */
export function DedicationField({
  label,
  value,
  defaultValue = "",
  onValueChange,
  maxLength = 24,
  name,
  required,
  hint,
  error,
  placeholder,
  previewFont = "display",
  previewLabel = "כך זה ייראה",
  className,
}: DedicationFieldProps) {
  const [inner, setInner] = useState(defaultValue);
  const text = value ?? inner;
  const uid = useId();
  const inputId = `${uid}-input`;
  const hintId = `${uid}-hint`;
  const countId = `${uid}-count`;
  const errorId = `${uid}-error`;
  const remaining = maxLength - [...text].length;
  const announce = remaining <= 5 ? (remaining === 0 ? "הגעתם למספר התווים המרבי" : `נשארו ${remaining} תווים`) : "";

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <label htmlFor={inputId} className={cx("text-small font-medium", error ? "text-error" : "text-fg")}>
        {label}
        {!required ? <span className="font-normal text-fg-2"> (לא חובה)</span> : null}
      </label>
      {hint ? (
        <p id={hintId} className="text-small text-fg-2">
          {hint}
        </p>
      ) : null}
      <input
        id={inputId}
        name={name}
        type="text"
        dir="auto"
        value={text}
        maxLength={maxLength}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="done"
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hint && hintId, countId, error && errorId) || undefined}
        onChange={(e) => {
          const next = e.target.value;
          if (value === undefined) setInner(next);
          onValueChange?.(next);
        }}
        className={cx(fieldControlClasses, "min-h-[var(--control-h)]")}
      />
      <div className="flex items-start justify-between gap-3 text-small">
        {error ? <FieldError id={errorId}>{error}</FieldError> : <span />}
        <p id={countId} className={cx("shrink-0 tabular-nums", remaining <= 5 ? "font-semibold text-fg" : "text-fg-2")}>
          <bdi dir="ltr">
            {maxLength - remaining}/{maxLength}
          </bdi>
          <span className="sr-only"> תווים</span>
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {previewFont ? (
        <figure className="mt-1 border-t-[3px] border-fg bg-raised px-4 pt-4 pb-5 text-center text-ink">
          <figcaption className="text-micro text-ink/80">{previewLabel}</figcaption>
          <p dir="auto" className={cx("mt-2 min-h-10 text-subtitle leading-tight break-words", fontClass[previewFont], text ? "text-ink" : "text-ink/75")}>
            {text || placeholder || " "}
          </p>
        </figure>
      ) : null}
    </div>
  );
}
