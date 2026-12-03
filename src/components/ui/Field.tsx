import { cloneElement, isValidElement, useId, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx";
import { ChevronDownIcon, CircledBangMark } from "./icons";

/*
 * Form fields (docs/design/00 section 6.13). Calm on every ground: raised paper, a 1px field border, 2px radius,
 * 16px or larger text, label above, hint and error below. The error border doubles and turns the error ink.
 * No ornament, texture or tilt in or around a field.
 */

/** Shared look of the text controls. The input's own text is the dark ink, because raised paper is always light. */
export const fieldControlClasses = cx(
  "w-full rounded-control border border-field bg-raised px-4 font-body text-body text-ink",
  "placeholder:text-ink/70 hover:border-ink focus-visible:border-ink",
  "aria-invalid:border-2 aria-invalid:border-error aria-invalid:px-[15px]",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

type LtrProp = {
  /**
   * Left-to-right value (email, phone, codes): `dir="ltr"` and aligned to the end of the box, which in an RTL page
   * lines it up under the label. On by default for type email, tel and url.
   */
  ltr?: boolean;
};

export type TextInputProps = InputHTMLAttributes<HTMLInputElement> & LtrProp;

/** A 50px text input. Use inside `Field`, which supplies the id, the label and the error wiring. */
export function TextInput({ ltr, type = "text", className, ...rest }: TextInputProps) {
  const isLtr = ltr ?? (type === "email" || type === "tel" || type === "url");
  return <input type={type} dir={isLtr ? "ltr" : rest.dir} className={cx(fieldControlClasses, "min-h-[var(--control-h)]", isLtr && "text-end", className)} {...rest} />;
}

export type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & LtrProp;

/** A multi-line field, at least three lines tall. */
export function TextArea({ ltr, className, rows = 4, ...rest }: TextAreaProps) {
  return <textarea rows={rows} dir={ltr ? "ltr" : rest.dir} className={cx(fieldControlClasses, "min-h-28 py-3 leading-normal", ltr && "text-end", className)} {...rest} />;
}

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

/** A native select with a small drawn chevron at the inline end. */
export function Select({ className, children, ...rest }: SelectProps) {
  return (
    <span className="relative block">
      <select className={cx(fieldControlClasses, "min-h-[var(--control-h)] cursor-pointer appearance-none pe-11", className)} {...rest}>
        {children}
      </select>
      <ChevronDownIcon size={18} className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-ink" />
    </span>
  );
}

export type FieldErrorProps = { id?: string; children: ReactNode; className?: string };

/** The message under a field in error: weight 600, the error ink, a circled "!" in front. */
export function FieldError({ id, children, className }: FieldErrorProps) {
  return (
    <p id={id} className={cx("flex items-start gap-2 text-small font-semibold text-error", className)}>
      <CircledBangMark className="mt-[0.15em] shrink-0" />
      <span>{children}</span>
    </p>
  );
}

type ControlProps = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false"; required?: boolean };

export type FieldProps = {
  /** Visible label above the control. */
  label: ReactNode;
  /** One control element: TextInput, TextArea, Select, or any element that takes id and aria attributes. */
  children: ReactElement<ControlProps>;
  /** Help under the control, in the secondary colour. */
  hint?: ReactNode;
  /** Error message. Pass it only while the value is wrong, and clear it as soon as the value is valid. */
  error?: ReactNode;
  /** Marks the label "(לא חובה)". Required fields carry no mark. */
  optional?: boolean;
  /** The control's id. Generated when omitted. */
  id?: string;
  className?: string;
};

/**
 * Label above, control, hint and error below. Wires `id`, `aria-describedby` and `aria-invalid` into the child, so
 * the error is announced with the field and the summary's links can jump to it.
 */
export function Field({ label, children, hint, error, optional, id, className }: FieldProps) {
  const uid = useId();
  const fieldId = id ?? children.props.id ?? `${uid}-field`;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = cx(children.props["aria-describedby"], hint ? hintId : undefined, error ? errorId : undefined) || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, { id: fieldId, "aria-describedby": describedBy, "aria-invalid": error ? true : children.props["aria-invalid"] })
    : children;
  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <label htmlFor={fieldId} className={cx("text-small font-medium", error ? "text-error" : "text-fg")}>
        {label}
        {optional ? <span className="font-normal text-fg-2"> (לא חובה)</span> : null}
      </label>
      {control}
      {hint ? (
        <p id={hintId} className="text-small text-fg-2">
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}
