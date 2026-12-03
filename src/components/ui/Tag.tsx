import type { ReactNode } from "react";
import type { Availability, Product } from "@/core/schemas";
import { formatAvailability, productTypeLabel } from "@/core/format";
import { cx } from "./cx";

/**
 * Status labels: outlined, 2px radius, text in the ground's text colour, and a SHAPE in front of the words, so
 * a state is never told by colour alone (docs/02 section 2.7, docs/design/00 section 6.13).
 *
 * Shapes:
 *   tick      done, all right                     (tone "sage")
 *   half      in progress, pending                (tone "sky")
 *   triangle  needs attention, new, draft         (tone "honey")
 *   diamond   waiting on someone, one of a kind   (tone "blush")
 *   square    finished and closed, sold           (tone "linen")
 *   dash      idle, nothing to do                 (tone "outline")
 *   disc      ready now                           (availability)
 *   open      made to order                       (availability)
 *   drop      made by Tamara's hand               (source)
 *
 * The tone names are the old chip colours, kept so existing callers keep working; they now choose a shape.
 */
export type TagTone = "sage" | "sky" | "honey" | "blush" | "linen" | "outline";
export type StatusShape = "tick" | "half" | "triangle" | "diamond" | "square" | "dash" | "disc" | "open" | "drop" | "none";

const toneShape: Record<TagTone, StatusShape> = {
  sage: "tick",
  sky: "half",
  honey: "triangle",
  blush: "diamond",
  linen: "square",
  outline: "dash",
};

/** A 12px status mark in the current text colour. Decorative: the label beside it carries the words. */
export function StatusMark({ shape, className }: { shape: StatusShape; className?: string }) {
  if (shape === "none") return null;
  const common = { width: 12, height: 12, viewBox: "0 0 12 12", "aria-hidden": true, focusable: false, className: cx("shrink-0", className) } as const;
  switch (shape) {
    case "disc":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="5" fill="currentColor" />
        </svg>
      );
    case "open":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "half":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 1.5a4.5 4.5 0 0 1 0 9z" fill="currentColor" />
        </svg>
      );
    case "diamond":
      return (
        <svg {...common}>
          <path d="M6 .75 11.25 6 6 11.25.75 6z" fill="currentColor" />
        </svg>
      );
    case "square":
      return (
        <svg {...common}>
          <rect x="1.75" y="1.75" width="8.5" height="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "triangle":
      return (
        <svg {...common}>
          <path d="M6 .75 11.5 11H.5z" fill="currentColor" />
        </svg>
      );
    case "tick":
      return (
        <svg {...common}>
          <path d="M1.5 6.25 4.5 9.25 10.5 2.75" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
        </svg>
      );
    case "dash":
      return (
        <svg {...common}>
          <path d="M1.5 6h9" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case "drop":
      return (
        <svg {...common}>
          <path d="M6 .75C4.5 3.75 2.25 5.5 2.25 7.75a3.75 3.75 0 0 0 7.5 0C9.75 5.5 7.5 3.75 6 .75Z" fill="currentColor" />
        </svg>
      );
  }
}

export type TagProps = {
  /** Chooses the default shape (see the table above). */
  tone?: TagTone;
  /** Overrides the shape that `tone` would choose. */
  mark?: StatusShape;
  /** sm is the compact label used under product names. */
  size?: "md" | "sm";
  /** "outline" (default): an outlined label. "type": the mark and words only, for lists set as type. */
  variant?: "outline" | "type";
  /** Let long wording wrap (product-page labels); short labels never wrap. */
  wrap?: boolean;
  children: ReactNode;
  className?: string;
};

export function Tag({ tone = "linen", mark, size = "md", variant = "outline", wrap, children, className }: TagProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 font-body font-medium leading-tight text-fg",
        wrap ? "py-1 whitespace-normal" : "whitespace-nowrap",
        variant === "outline" && "rounded-control border border-line-strong",
        variant === "type" ? "text-small" : size === "md" ? "min-h-7 px-2.5 text-small" : "min-h-6 px-2 text-micro",
        className,
      )}
    >
      <StatusMark shape={mark ?? toneShape[tone]} />
      {children}
    </span>
  );
}

export type FlagProps = { children: ReactNode; className?: string };

/** Something unconfirmed or a placeholder ("ממתין לאישור"): a dashed outline, a diamond, neutral words. */
export function Flag({ children, className }: FlagProps) {
  return (
    <span className={cx("inline-flex min-h-6 items-center gap-1.5 rounded-control border border-dashed border-fg-2 px-2 font-body text-micro font-medium leading-tight whitespace-nowrap text-fg-2", className)}>
      <StatusMark shape="diamond" />
      {children}
    </span>
  );
}

const sourceShort: Record<Product["type"], string> = {
  handmade: "תמרה מכינה",
  supplied: "תמרה מספקת",
  printful: "מודפס לפי הזמנה",
};

const sourceShape: Record<Product["type"], StatusShape> = {
  handmade: "drop",
  supplied: "square",
  printful: "half",
};

export type SourceTagProps = {
  type: Product["type"];
  /** Long wording for the product page ("תמרה מכינה בעצמה", "מודפס לפי הזמנה, מיוצר ונשלח ע״י Printful"). */
  long?: boolean;
  size?: TagProps["size"];
  variant?: TagProps["variant"];
  className?: string;
};

/** Where an item comes from: handmade (drop), supplied (square), printed on demand (half circle). */
export function SourceTag({ type, long, size, variant, className }: SourceTagProps) {
  const text = long ? productTypeLabel[type] : sourceShort[type];
  return (
    <Tag mark={sourceShape[type]} size={size} variant={variant} wrap={long} className={className}>
      {type === "printful" && long ? <span>{text.replace("Printful", "")}<bdi>Printful</bdi></span> : text}
    </Tag>
  );
}

function availabilityShort(a: Availability): string {
  switch (a.mode) {
    case "in_stock":
      return a.qty > 0 ? "מוכן למסירה" : "אזל כרגע";
    case "made_to_order":
      return "בהכנה לפי הזמנה";
    case "one_of_a_kind":
      return a.sold ? "נמכר" : "פריט יחיד";
  }
}

function availabilityShape(a: Availability): StatusShape {
  if (a.mode === "in_stock") return a.qty > 0 ? "disc" : "square";
  if (a.mode === "one_of_a_kind") return a.sold ? "square" : "diamond";
  return "open";
}

export type AvailabilityTagProps = {
  availability: Availability;
  /** Long wording with lead time ("בהכנה לפי הזמנה, כ־7 ימי עבודה") for the product page. */
  long?: boolean;
  size?: TagProps["size"];
  variant?: TagProps["variant"];
  className?: string;
};

/** Stock state: ready now (filled disc), made to order (open disc), one of a kind (diamond), sold or out (square). */
export function AvailabilityTag({ availability, long, size, variant, className }: AvailabilityTagProps) {
  return (
    <Tag mark={availabilityShape(availability)} size={size} variant={variant} wrap={long} className={className}>
      {long ? formatAvailability(availability) : availabilityShort(availability)}
    </Tag>
  );
}
