"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import { ErrorMark } from "./icons";
import "./ui.css";

export type ErrorSummaryProps = {
  /** One entry per field in error: the field's id (the link target) and the same message the field shows. */
  errors: Array<{ fieldId: string; message: ReactNode }>;
  /** Plain-weight heading. */
  title?: ReactNode;
  /** Take focus when shown (after a failed submit). Default true. */
  focusOnMount?: boolean;
  /** Heading level inside the form. */
  headingLevel?: 2 | 3;
  className?: string;
};

/**
 * At the top of a form after a failed submit: a 3px error bar at the inline start (6px while focused), a faint
 * tint, a boxed cross, a heading and links that move focus to each field. Remove it, or shorten the list, as
 * fields become valid. Renders nothing when there are no errors.
 */
export function ErrorSummary({ errors, title = "צריך לתקן כמה פרטים לפני השליחה", focusOnMount = true, headingLevel = 2, className }: ErrorSummaryProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const count = errors.length;
  useEffect(() => {
    if (focusOnMount && count > 0) ref.current?.focus();
  }, [focusOnMount, count]);
  if (count === 0) return null;
  const Heading = `h${headingLevel}` as const;
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-labelledby={titleId} data-testid="error-summary" className={cx("ui-error-summary flex items-start gap-3 py-4 pe-4 ps-4 text-fg", className)}>
      <ErrorMark className="mt-1 shrink-0 text-error" />
      <div className="min-w-0">
        <Heading id={titleId} className="font-body text-body font-normal leading-normal">
          {title}
        </Heading>
        <ul className="mt-2 flex flex-col gap-1">
          {errors.map((e) => (
            <li key={e.fieldId}>
              <a
                href={`#${e.fieldId}`}
                className="inline-flex min-h-11 items-center font-semibold text-error"
                onClick={(ev) => {
                  const field = document.getElementById(e.fieldId);
                  if (!field) return;
                  ev.preventDefault();
                  field.focus();
                  field.scrollIntoView({ block: "center" });
                }}
              >
                {e.message}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
