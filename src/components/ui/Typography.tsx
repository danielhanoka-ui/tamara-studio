import type { ElementType, ReactNode } from "react";
import { cx } from "./cx";
import "./ui.css";

/*
 * Display type (docs/02 section 2.5). Sizes are tokens; Hebrew gets no letter-spacing and display line-heights
 * about 0.1 looser than the source. Every heading balances its lines. Colours follow the ground.
 */

type TextProps = {
  children: ReactNode;
  /** The element to render. Statement and Title default to h2, Lead to p. Choose what the outline needs. */
  as?: ElementType;
  id?: string;
  className?: string;
};

export type StatementProps = TextProps & {
  /** The smaller statement size (page heads, the closing band, the footer). */
  small?: boolean;
};

/** A short sentence ending with a full stop, in the display serif at 800. The largest type on a page. */
export function Statement({ children, as: Tag = "h2", small, id, className }: StatementProps) {
  return (
    <Tag
      id={id}
      className={cx(
        "font-display font-extrabold text-balance text-fg",
        small ? "max-w-[13em] text-statement-small leading-[1.04]" : "max-w-[11em] text-statement leading-[1.02]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export type TitleProps = TextProps & {
  /** The working-screen title: same family, weight 800, its own size. */
  working?: boolean;
};

/** A section or page title in the display serif at 700 (800 on working screens). */
export function Title({ children, as: Tag = "h2", working, id, className }: TitleProps) {
  return (
    <Tag
      id={id}
      className={cx(
        "font-display text-balance text-fg",
        working ? "text-working-title leading-[1.1] font-extrabold" : "text-title leading-[1.14] font-bold",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** A heading one step below a title: the display serif at 600, subtitle size. */
export function Subtitle({ children, as: Tag = "h3", id, className }: TextProps) {
  return (
    <Tag id={id} className={cx("font-display text-subtitle leading-[1.25] font-semibold text-balance text-fg", className)}>
      {children}
    </Tag>
  );
}

export type LeadProps = TextProps & {
  /** Set the lead in the display serif (the one-line offer under a statement); default is the text sans. */
  serif?: boolean;
};

/** The opening line under a statement or title: lead size, at most 34em wide, in the secondary text colour. */
export function Lead({ children, as: Tag = "p", serif, id, className }: LeadProps) {
  return (
    <Tag id={id} className={cx("max-w-[34em] text-lead leading-[1.55] text-pretty text-fg-2", serif && "font-display", className)}>
      {children}
    </Tag>
  );
}

export type NumeralProps = {
  /** The number; shown with two digits ("01"). */
  value: number;
  /** "sequence" for a real sequence (default), "index" for the smaller numerals of an index list. */
  size?: "sequence" | "index";
  className?: string;
};

/**
 * A cut numeral: two digits in the ground's action ink at 800, with a second copy as a 1.25px outline in the
 * ground's text colour, offset by the register. Never wraps. Hidden from assistive technology: repeat the number
 * as visually hidden text in the item's heading. Only for a real sequence.
 */
export function Numeral({ value, size = "sequence", className }: NumeralProps) {
  const n = String(value).padStart(2, "0");
  return <span aria-hidden="true" data-n={n} className={cx("ui-numeral", size === "index" ? "text-numeral-index" : "text-numeral", className)} />;
}
