import type { ReactNode } from "react";
import { cx } from "./cx";
import { Ornament } from "./Ornaments";

export type EmptyStateProps = {
  /** One sentence, e.g. "עוד לא יצקתי משהו כזה. רוצה שננסה?". */
  message: ReactNode;
  /** One action, usually a Button. */
  action?: ReactNode;
  /** Picture slot. Defaults to a small resin-drop ornament in the action colour. */
  illustration?: ReactNode;
  className?: string;
};

/** Empty catalog, empty list, 404: one small ornament, one sentence in the serif, one action. */
export function EmptyState({ message, action, illustration, className }: EmptyStateProps) {
  return (
    <div className={cx("flex flex-col items-center gap-5 px-4 py-10 text-center", className)}>
      <div className="flex items-center justify-center">{illustration ?? <Ornament name="drop" className="h-16 w-13 text-action" />}</div>
      <p className="max-w-[28ch] text-balance font-display text-subtitle leading-snug font-semibold text-fg">{message}</p>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
