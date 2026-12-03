"use client";

import { useState } from "react";
import { Chip } from "./Chip";
import { cx } from "./cx";
import "./ui.css";

export type FilterOption = { value: string; label: string; count?: number };

export type FilterChipsProps = {
  /** Accessible name of the row, e.g. "סינון הקטלוג". */
  label: string;
  options: FilterOption[];
  /** Controlled selection. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** false: choosing a chip clears the others (and choosing it again clears it). */
  multiple?: boolean;
  /** Bleed to the screen edges inside a padded container (uses negative inline margin of 16px). */
  bleed?: boolean;
  className?: string;
};

/**
 * One row of filter chips that scrolls sideways on narrow screens (starting from the right in RTL).
 * Each chip is a toggle button; for URL-driven filters render `Chip` links inside your own row instead.
 */
export function FilterChips({ label, options, value, defaultValue = [], onValueChange, multiple = true, bleed, className }: FilterChipsProps) {
  const [inner, setInner] = useState<string[]>(defaultValue);
  const selected = value ?? inner;

  function toggle(v: string) {
    const on = selected.includes(v);
    const next = multiple ? (on ? selected.filter((x) => x !== v) : [...selected, v]) : on ? [] : [v];
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  }

  return (
    <div role="group" aria-label={label} className={cx("ui-scroll-row flex snap-x gap-2 overflow-x-auto py-2", bleed ? "-mx-4 scroll-px-4 px-4" : "-mx-2 px-2", className)}>
      {options.map((o) => (
        <Chip key={o.value} selected={selected.includes(o.value)} count={o.count} onClick={() => toggle(o.value)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}
