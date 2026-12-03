import type { ReactNode } from "react";
import { cx } from "./cx";
import { DryIcon, HomeIcon, PackedIcon, PourIcon, ReceivedIcon, SketchIcon } from "./icons";

export type TimelineStep = {
  key: string;
  label: string;
  /** Optional date or note under the label, already formatted (e.g. "12.3"). */
  detail?: ReactNode;
  /** Kept for compatibility. The print run shows numbered blocks, not icons. */
  icon?: ReactNode;
};

/** The six stations of an order (docs/01 section 1.6, "/o/[token]"). */
export const defaultTimelineSteps: TimelineStep[] = [
  { key: "received", label: "התקבלה", icon: <ReceivedIcon /> },
  { key: "design", label: "אישור עיצוב", icon: <SketchIcon /> },
  { key: "pour", label: "יציקה", icon: <PourIcon /> },
  { key: "finish", label: "ייבוש וגימור", icon: <DryIcon /> },
  { key: "packed", label: "ארוז", icon: <PackedIcon /> },
  { key: "delivered", label: "נמסר", icon: <HomeIcon /> },
];

export type StatusTimelineProps = {
  /** Index of the station in progress (0–5). Earlier stations are done. Pass `steps.length` when all are done. */
  current: number;
  steps?: TimelineStep[];
  /** Accessible name of the list. */
  label?: string;
  className?: string;
};

const stateText = { done: "הושלם", current: "בשלב הזה", upcoming: "בהמשך" } as const;

/**
 * Order progress as a print run (docs/design/00 section 6.16): one small numbered block per station. Done is inked
 * (filled with the text colour, numeral in the ground colour); the current one has a 2.5px action-colour border
 * with a 1.5px outline outside it and is NOT filled; the rest are thin outlines. A real <progress> is kept for
 * assistive technology, visually hidden, and a text line gives the count. Each station also says its state in
 * words (visible for the current one), so nothing rests on colour or fill alone.
 */
export function StatusTimeline({ current, steps = defaultTimelineSteps, label = "מצב ההזמנה", className }: StatusTimelineProps) {
  const total = steps.length;
  const done = Math.max(0, Math.min(current, total));
  return (
    <div className={cx("flex flex-col gap-4", className)}>
      <progress className="sr-only" value={done} max={total} aria-label={label} />
      <ol aria-label={label} className="grid grid-cols-1 gap-3 md:grid-cols-none md:auto-cols-fr md:grid-flow-col md:gap-2">
        {steps.map((step, i) => {
          const state = i < current ? "done" : i === current ? "current" : "upcoming";
          return (
            <li
              key={step.key}
              aria-current={state === "current" ? "step" : undefined}
              className="flex items-center gap-4 md:flex-col md:items-start md:gap-2"
            >
              <span
                aria-hidden="true"
                className={cx(
                  "inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-control font-display text-lead leading-none font-extrabold",
                  state === "done" && "border border-fg bg-fg text-band",
                  state === "current" && "border-[2.5px] border-action text-fg outline-[1.5px] outline-offset-2 outline-fg outline-solid",
                  state === "upcoming" && "border border-line-strong text-fg-2",
                )}
              >
                <bdi>{String(i + 1).padStart(2, "0")}</bdi>
              </span>
              <span className="flex flex-col">
                <span className={cx("text-body leading-snug", state === "current" ? "font-semibold text-fg" : state === "done" ? "text-fg" : "text-fg-2")}>{step.label}</span>
                {state === "current" ? <span className="text-small font-semibold text-fg">{stateText.current}</span> : <span className="sr-only">{stateText[state]}</span>}
                {step.detail ? <span className="text-small text-fg-2">{step.detail}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-small text-fg-2">
        <bdi className="figures">{done}</bdi> מתוך <bdi className="figures">{total}</bdi> שלבים הושלמו
      </p>
    </div>
  );
}
