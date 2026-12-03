import type { ReactNode } from "react";
import { cx } from "./cx";
import { PlusIcon } from "./icons";
import "./ui.css";

export type AccordionItemProps = {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Same `name` on several items makes them exclusive: opening one closes the others (native). */
  name?: string;
  id?: string;
  className?: string;
};

/**
 * One FAQ row, built on native <details>/<summary>: keyboard (Enter, Space) and screen-reader support come from
 * the browser, it works without JavaScript, and find-in-page opens it. The question is in the serif; a plus of
 * two 1.5px strokes at the inline end turns 45 degrees into a cross when open. The row is at least 56px tall.
 */
export function AccordionItem({ title, children, defaultOpen, name, id, className }: AccordionItemProps) {
  return (
    <details id={id} name={name} open={defaultOpen} className={cx("ui-accordion group border-b border-line", className)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-lead leading-snug font-semibold text-fg">
        <span>{title}</span>
        <PlusIcon size={22} className="ui-plus shrink-0" />
      </summary>
      <div className="max-w-[42rem] pb-6 text-body leading-relaxed text-fg-2">{children}</div>
    </details>
  );
}

export type AccordionProps = {
  items: Array<{ id?: string; title: ReactNode; content: ReactNode; defaultOpen?: boolean }>;
  /** Only one item open at a time. */
  exclusive?: boolean;
  /** Group name for exclusive mode; needed when two exclusive accordions share a page. */
  name?: string;
  className?: string;
};

/** Product details and FAQ: native disclosures between hairlines. */
export function Accordion({ items, exclusive, name = "accordion", className }: AccordionProps) {
  return (
    <div className={cx("border-t border-line", className)}>
      {items.map((item, i) => (
        <AccordionItem key={item.id ?? i} id={item.id} title={item.title} defaultOpen={item.defaultOpen} name={exclusive ? name : undefined}>
          {item.content}
        </AccordionItem>
      ))}
    </div>
  );
}
