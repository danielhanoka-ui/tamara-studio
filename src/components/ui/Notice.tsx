import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { ErrorMark, InfoMark, TickMark, WarningMark } from "./icons";

export type NoticeTone = "info" | "success" | "warning" | "error";

const marks: Record<NoticeTone, typeof InfoMark> = {
  info: InfoMark,
  success: TickMark,
  warning: WarningMark,
  error: ErrorMark,
};

export type NoticeProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  /** info: "i" in a circle. success: a tick. warning: a triangle with "!". error: a boxed cross, in the error ink. */
  tone?: NoticeTone;
  /** Optional short heading line, set in the text weight 600. */
  title?: ReactNode;
  children?: ReactNode;
};

/**
 * A flat notice: a 2px bar at the inline start, a mark, words. No fill, no box. Only the error notice takes the
 * ground's error colour; the others stay in the text colour. Pass `role="status"` or `role="alert"` when the
 * notice appears after load.
 */
export function Notice({ tone = "info", title, children, className, ...rest }: NoticeProps) {
  const Mark = marks[tone];
  const error = tone === "error";
  return (
    <div
      data-tone={tone}
      className={cx("flex items-start gap-3 border-s-2 py-1 ps-4 text-body leading-normal", error ? "border-error text-error" : "border-fg text-fg", className)}
      {...rest}
    >
      <Mark className="mt-[0.2em] shrink-0" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cx(title ? "mt-0.5" : undefined, !error && "text-fg-2")}>{children}</div> : null}
      </div>
    </div>
  );
}

export type NoteProps = { children: ReactNode; className?: string };

/** Honest small print: a short paragraph in the secondary colour with a 1px strong line at the inline start. */
export function Note({ children, className }: NoteProps) {
  return <p className={cx("max-w-[42rem] border-s border-line-strong ps-3 text-small text-fg-2", className)}>{children}</p>;
}
