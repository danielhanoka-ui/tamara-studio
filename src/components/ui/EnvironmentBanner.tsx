import type { ReactNode } from "react";
import { cx } from "./cx";

export type EnvironmentBannerProps = {
  /** The existing sentence, e.g. "אתר הדגמה. המוצרים, המחירים והתמונות כאן הם דוגמה בלבד." */
  children: ReactNode;
  /** Optional first words set apart in the action colour at weight 600 (docs/design/00 section 6.1). */
  lead?: ReactNode;
  /** Accessible name of the region. */
  label?: string;
  className?: string;
};

/**
 * A thin dark bar above the header that tells the truth about a site that is not live. Always the dark ground;
 * paper-coloured small text. Shown on every page of a demo deployment.
 */
export function EnvironmentBanner({ children, lead, label = "הודעה על האתר", className }: EnvironmentBannerProps) {
  return (
    <section aria-label={label} data-site-chrome className={cx("band-dark w-full px-4 py-1.5 text-micro leading-snug", className)}>
      <p className="mx-auto max-w-[var(--container)] text-center">
        {lead ? <span className="font-semibold text-action">{lead} </span> : null}
        {children}
      </p>
    </section>
  );
}
