import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { CheckIcon } from "./icons";
import "./ui.css";

type ChipBase = {
  selected?: boolean;
  /** Optional count shown after the label, e.g. number of matching items. */
  count?: number;
  children: ReactNode;
  className?: string;
};

export type ChipButtonProps = ChipBase & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
/** Link chips suit URL-based filters (server-rendered catalog). `selected` sets aria-current. */
export type ChipLinkProps = ChipBase & { href: string; scroll?: boolean };
export type ChipProps = ChipButtonProps | ChipLinkProps;

/** A rectangular label with a 2px radius. Selected: filled with the text colour, words in the ground colour. */
export function chipClasses(selected: boolean | undefined, className?: string) {
  return cx(
    "ui-chip inline-flex min-h-12 shrink-0 cursor-pointer snap-start items-center gap-1.5 rounded-control border px-3.5 font-body text-small font-medium whitespace-nowrap no-underline",
    selected ? "border-fg bg-fg text-band" : "border-line-strong bg-transparent text-fg hover:border-fg",
    className,
  );
}

/** A filter chip: a toggle button (aria-pressed) or a link. Selected chips are inked and carry a check. */
export function Chip(props: ChipProps) {
  const { selected, count, children, className } = props;
  const inner = (
    <>
      {selected ? <CheckIcon size={16} className="-ms-0.5" /> : null}
      <span>{children}</span>
      {count !== undefined ? <bdi className={cx("font-normal", selected ? "text-band" : "text-fg-2")}>{count}</bdi> : null}
    </>
  );
  if (props.href !== undefined) {
    return (
      <Link href={props.href} scroll={props.scroll ?? false} aria-current={selected ? "true" : undefined} className={chipClasses(selected, className)}>
        {inner}
      </Link>
    );
  }
  const { selected: _s, count: _c, children: _ch, className: _cl, type = "button", ...button } = props;
  return (
    <button type={type} aria-pressed={selected ?? false} className={chipClasses(selected, className)} {...button}>
      {inner}
    </button>
  );
}
