import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";
import "./ui.css";

/*
 * Ornaments (docs/design/00 section 6.11): single-colour SVG masks in public/print, filled with currentColor, so
 * one file serves every ground. All are hidden from assistive technology. At most ONE ornament and ONE seal may
 * be visible per screen, and none near fields.
 */

export type OrnamentName = "drop" | "pour" | "flake" | "pomegranate" | "divider-motif" | "marks-strip" | "seal" | "corner";

/** The public path of an ornament mask. */
export function ornamentSrc(name: OrnamentName) {
  return `/print/${name}.svg`;
}

function maskStyle(name: OrnamentName, style?: CSSProperties): CSSProperties {
  return { ...style, ["--ui-mask" as string]: `url("${ornamentSrc(name)}")` };
}

export type OrnamentProps = {
  name: OrnamentName;
  /** Size it with width and height utilities; the colour is the current text colour (e.g. `text-action`). */
  className?: string;
  /** Mirror in RTL. Only for shapes with a direction and no handedness. */
  mirror?: boolean;
};

/** One ornament mark, filled with currentColor. Ornament sources: a resin drop, a pour line, a gold-leaf flake, a
 * pomegranate (Judaica only). */
export function Ornament({ name, className, mirror }: OrnamentProps) {
  return <span aria-hidden="true" data-mirror={mirror || undefined} className={cx("ui-mask inline-block", className)} style={maskStyle(name)} />;
}

export type DividerProps = { className?: string };

/** Two 1px rules in the text colour with the small motif between them. Mirrored in RTL. */
export function Divider({ className }: DividerProps) {
  return (
    <div aria-hidden="true" className={cx("flex items-center gap-4 text-fg", className)}>
      <span className="h-px flex-1 bg-current" />
      <span data-mirror className="ui-mask inline-block h-4 w-17 shrink-0" style={maskStyle("divider-motif")} />
      <span className="h-px flex-1 bg-current" />
    </div>
  );
}

export type MarksStripProps = { className?: string };

/** A 16px strip of small repeated marks in the action colour, used once as a border (above an index, in the footer). */
export function MarksStrip({ className }: MarksStripProps) {
  return <span aria-hidden="true" data-repeat className={cx("ui-mask block h-4 w-full text-action", className)} style={maskStyle("marks-strip")} />;
}

export type SealProps = { className?: string };

/** The seal: a disc with a motif cut out, in the seal ink, 3.25rem, rotated -8 degrees. One per screen at most. */
export function Seal({ className }: SealProps) {
  return <span aria-hidden="true" className={cx("ui-mask ui-seal inline-block size-13 shrink-0 text-seal", className)} style={maskStyle("seal")} />;
}

export type FrameProps = { children: ReactNode; className?: string };

/** A 2px rule with a 1px rule 8px inside it and a small corner mark at each corner: around ONE diagram or notice
 * per page, never around a form. The rules follow the text colour. */
export function Frame({ children, className }: FrameProps) {
  // Small cut diamonds sit on the inner rule at each corner: symmetric, so nothing needs mirroring in RTL.
  const corner = "absolute size-2 rotate-45 bg-current";
  return (
    <div className={cx("ui-frame p-6 text-fg", className)}>
      <span aria-hidden="true" className={cx(corner, "start-[3px] top-[3px]")} />
      <span aria-hidden="true" className={cx(corner, "end-[3px] top-[3px]")} />
      <span aria-hidden="true" className={cx(corner, "end-[3px] bottom-[3px]")} />
      <span aria-hidden="true" className={cx(corner, "start-[3px] bottom-[3px]")} />
      <div className="relative px-2 py-1">{children}</div>
    </div>
  );
}

export type DrawnLineProps = {
  /** Width utility; the line stretches to it. Colour is the current text colour (default the action colour). */
  className?: string;
};

/**
 * The one hand-drawn line of a page: it sits under a statement and draws itself as the statement scrolls in
 * (entry 40% to cover 45%), only when motion is allowed. Otherwise it is simply there.
 */
export function DrawnLine({ className }: DrawnLineProps) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 400 24" preserveAspectRatio="none" className={cx("ui-drawn-line block h-5 w-full text-action", className)}>
      <path pathLength={1} d="M4 15c40-7 78-9 118-6s74 7 112 3 86-10 120-8c12 1 26 4 42 8" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
