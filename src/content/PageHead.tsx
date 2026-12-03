import type { ReactNode } from "react";
import { Band } from "@/components/ui/Band";
import { cx } from "@/components/ui/cx";
import { Lead, Statement } from "@/components/ui/Typography";

export type PageHeadProps = {
  /** The page title, rendered as the page's one h1 in the display serif at 800 (the small statement size). */
  title: ReactNode;
  /** The opening line from the page's existing copy. */
  lead?: ReactNode;
  /** A short line under the lead: a former label above the heading, kept in its words but no longer an eyebrow. */
  note?: ReactNode;
  /** Actions under the lead (one primary at most, and only where the page has no other). */
  actions?: ReactNode;
  /**
   * At most ONE picture element chosen for the page: an ornament print, a seal, or nothing. It stands in the narrow
   * column from 60rem and under the type on phones. Service pages pass none.
   */
  picture?: ReactNode;
  /** Ground of the head. Paper by default; burgundy for what is offered (a category); blush for Tamara's voice. */
  ground?: "paper" | "burgundy" | "blush";
  /** Service pages end the head in a 1.5px rule instead of a picture. */
  rule?: boolean;
  /** Full-width content under the head's grid, inside the band (the filter row of the catalogue). */
  children?: ReactNode;
  /** Ragged bottom edge on an ink ground; set "straight" where the next band is ink too. */
  edgeBottom?: "ragged" | "straight";
  /** id for the h1 (for aria-labelledby on the page's main list). */
  titleId?: string;
  className?: string;
};

/**
 * The page head of every page that is not the home page (docs/design/00 section 6.21): bare paper (or the page's
 * one owned ground), the title as one statement, a lead, optional actions, and at most one picture. A 7/5 split
 * from 60rem; on phones the picture stands under the type. Service pages have no picture and end in a 1.5px rule.
 */
export function PageHead({ title, lead, note, actions, picture, ground = "paper", rule, children, edgeBottom, titleId, className }: PageHeadProps) {
  return (
    <Band
      ground={ground}
      padded={false}
      edgeBottom={edgeBottom}
      className={cx("pt-[clamp(2.5rem,7vw,7rem)]", ground === "paper" ? "pb-[clamp(2rem,4vw,4rem)]" : "pb-[clamp(3rem,6vw,6rem)]", className)}
    >
      <div className="mx-auto max-w-[var(--container)]">
        <div className={cx("grid gap-x-[var(--gutter)] gap-y-10", picture ? "main:grid-cols-[7fr_5fr] main:items-end" : undefined)}>
          <div className="flex min-w-0 flex-col gap-5">
            <PageTitle id={titleId}>{title}</PageTitle>
            {lead ? <Lead>{lead}</Lead> : null}
            {note ? <p className="text-small text-fg-2">{note}</p> : null}
            {actions ? <div className="mt-2 flex flex-col gap-4 stack:flex-row stack:flex-wrap stack:items-center">{actions}</div> : null}
          </div>
          {picture ? <div className="flex min-w-0 justify-start main:justify-end">{picture}</div> : null}
        </div>
        {rule ? <hr aria-hidden="true" className="mt-[clamp(2rem,4vw,3.5rem)] h-0 border-0 border-t-[1.5px] border-fg" /> : null}
        {children}
      </div>
    </Band>
  );
}

/** The page title alone: h1, the small statement size. For pages that compose their own head (FAQ, 404). */
export function PageTitle({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <Statement as="h1" small id={id} className={className}>
      {children}
    </Statement>
  );
}
