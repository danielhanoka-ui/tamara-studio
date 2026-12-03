import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { InfoMark, WarningMark } from "./icons";

export type SiteNoticeTone = "vacation" | "deadline" | "info";

export type SiteNoticeProps = {
  /** One short sentence, e.g. "הסטודיו בהפסקה עד 12.3. אפשר לכתוב לי, ואחזור כשאשוב". */
  children: ReactNode;
  /** vacation and info carry the "i" mark; a deadline before a holiday carries the triangle. Text is the ground's. */
  tone?: SiteNoticeTone;
  /** Optional link at the end of the sentence. */
  action?: { href: string; label: string };
  /** Accessible name of the landmark. */
  label?: string;
  className?: string;
};

/**
 * Top notice for a vacation or a pre-holiday order deadline: flat paper, one hairline underneath, and inside a
 * 2px bar at the inline start with a mark. A labelled region landmark (not <aside>, so it may also sit inside
 * <main>), readable before the header.
 */
export function SiteNotice({ children, tone = "info", action, label = "הודעה מהסטודיו", className }: SiteNoticeProps) {
  const Mark = tone === "deadline" ? WarningMark : InfoMark;
  return (
    <section aria-label={label} data-tone={tone} className={cx("w-full border-b border-line bg-band px-4 py-2.5 text-fg", className)}>
      <p className="mx-auto flex max-w-[var(--container-narrow)] items-start gap-2.5 border-s-2 border-fg ps-3 text-small leading-snug">
        <Mark size={18} className="mt-px shrink-0" />
        <span>
          {children}
          {action ? (
            <>
              {" "}
              <Link href={action.href} className="inline-flex min-h-6 items-center font-semibold">
                {action.label}
              </Link>
            </>
          ) : null}
        </span>
      </p>
    </section>
  );
}
