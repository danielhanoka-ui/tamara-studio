import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import "./ui.css";

export type Ground = "paper" | "blush" | "dark" | "burgundy" | "action";
export type BandEdge = "ragged" | "straight";

export type BandProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  /**
   * paper (default) · blush: Tamara's own voice · dark: real photographs, the footer · burgundy: what is offered
   * (catalogue, Judaica, the index) · action: the one closing band with the primary action, at most one per page.
   */
  ground?: Ground;
  children: ReactNode;
  /** Element to render: section (default), div, footer, header, aside. */
  as?: ElementType;
  /**
   * Top and bottom edges. Ink grounds (dark, burgundy, action) are ragged by default; paper grounds are straight.
   * Where two ink bands touch, set the shared edge to "straight" on both so no paper shows between them.
   */
  edgeTop?: BandEdge;
  edgeBottom?: BandEdge;
  /** Surface texture (grain on paper, mottle on ink). Turn it off on working screens around fields. Default on. */
  texture?: boolean;
  /** Block padding from the section token. Set false for a band that pads itself (a short foot band). */
  padded?: boolean;
};

const inkGrounds: Ground[] = ["dark", "burgundy", "action"];

/**
 * A full-width ground. Applies the band class (which sets every role colour), the surface in pseudo-elements
 * behind the content, and the ragged edges as CSS masks. Padding: the section token on the block axis, the
 * gutter on the inline axis. Never put a transform on a band. Put a container inside it for the content width.
 */
export function Band({ ground = "paper", children, as: Tag = "section", edgeTop, edgeBottom, texture = true, padded = true, className, ...rest }: BandProps) {
  const ink = inkGrounds.includes(ground);
  const top = edgeTop ?? (ink ? "ragged" : "straight");
  const bottom = edgeBottom ?? (ink ? "ragged" : "straight");
  return (
    <Tag
      data-ground={ground}
      data-texture={texture || undefined}
      data-edge-top={top}
      data-edge-bottom={bottom}
      className={cx("ui-band", `band-${ground}`, padded && "py-[var(--section)]", "px-[var(--gutter)]", className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
