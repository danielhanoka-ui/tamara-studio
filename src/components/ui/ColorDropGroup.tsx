"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { Material } from "@/core/schemas";
import { ColorDrop } from "./ColorDrop";
import { cx } from "./cx";
import { FieldError } from "./Field";
import { ChevronDownIcon } from "./icons";

export type ColorDropGroupProps = {
  /** Colours from the materials board, in display order. Unavailable ones are shown but cannot be chosen. */
  materials: Material[];
  /** Visible group label, e.g. "גוון". The chosen colour's name is shown next to it. */
  label: string;
  /** Controlled selection (material id). `null` means nothing chosen yet. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (id: string, material: Material) => void;
  /** How many swatches before the "עוד גוונים" expander. */
  initialCount?: number;
  /** Adds a hidden input so the choice is submitted with a form. */
  name?: string;
  required?: boolean;
  /** Error text shown under the group (e.g. "צריך לבחור גוון"). */
  error?: string;
  className?: string;
};

/**
 * Colour swatches as a radio group. Each swatch is a real button (role="radio") with the colour's name visible
 * beneath it; the chosen one gets an outline in the text colour and a check mark. Arrow keys move and select (in visual order,
 * so ArrowLeft goes forward in RTL), Home and End jump; Tab enters and leaves the group as one stop.
 */
export function ColorDropGroup({
  materials,
  label,
  value,
  defaultValue = null,
  onValueChange,
  initialCount = 6,
  name,
  required,
  error,
  className,
}: ColorDropGroupProps) {
  const [inner, setInner] = useState<string | null>(defaultValue);
  const selected = value !== undefined ? value : inner;
  const selectedIndex = materials.findIndex((m) => m.id === selected);
  const [expanded, setExpanded] = useState(selectedIndex >= initialCount);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const uid = useId();
  const labelId = `${uid}-label`;
  const errorId = `${uid}-error`;
  const listId = `${uid}-list`;

  const overflow = materials.length > initialCount;
  const visible = expanded || !overflow ? materials : materials.slice(0, initialCount);
  const enabledIdx = visible.map((m, i) => (m.available ? i : -1)).filter((i) => i >= 0);
  // The roving tab stop: the chosen swatch, or the first available one.
  const focusIdx = selectedIndex >= 0 && selectedIndex < visible.length ? selectedIndex : (enabledIdx[0] ?? -1);

  function choose(i: number) {
    const m = visible[i];
    if (!m || !m.available) return;
    if (value === undefined) setInner(m.id);
    onValueChange?.(m.id, m);
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const pos = enabledIdx.indexOf(i);
    let next: number | undefined;
    switch (e.key) {
      case "ArrowLeft":
        next = enabledIdx[(pos + (rtl ? 1 : -1) + enabledIdx.length) % enabledIdx.length];
        break;
      case "ArrowRight":
        next = enabledIdx[(pos + (rtl ? -1 : 1) + enabledIdx.length) % enabledIdx.length];
        break;
      case "ArrowDown":
        next = enabledIdx[(pos + 1) % enabledIdx.length];
        break;
      case "ArrowUp":
        next = enabledIdx[(pos - 1 + enabledIdx.length) % enabledIdx.length];
        break;
      case "Home":
        next = enabledIdx[0];
        break;
      case "End":
        next = enabledIdx[enabledIdx.length - 1];
        break;
      default:
        return;
    }
    e.preventDefault();
    if (next === undefined) return;
    refs.current[next]?.focus();
    choose(next);
  }

  const selectedName = selectedIndex >= 0 ? materials[selectedIndex]?.name : undefined;

  return (
    <div className={cx("flex flex-col gap-3", className)}>
      <p id={labelId} className={cx("text-small font-medium", error ? "text-error" : "text-fg")}>
        {label}
        {selectedName ? <span className="font-normal text-fg-2">: {selectedName}</span> : null}
      </p>
      <div
        id={listId}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-x-1 gap-y-3"
      >
        {visible.map((m, i) => {
          const isSelected = m.id === selected;
          return (
            <button
              key={m.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-disabled={!m.available || undefined}
              tabIndex={i === focusIdx ? 0 : -1}
              onClick={() => choose(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cx(
                "flex min-h-12 flex-col items-center gap-2 rounded-control px-1 pt-1.5 pb-1 text-center",
                m.available ? "cursor-pointer" : "cursor-not-allowed",
              )}
            >
              <span className={cx("relative", !m.available && "opacity-45")}>
                <ColorDrop color={m.color} kind={m.kind} selected={isSelected} />
                {!m.available ? <span aria-hidden="true" className="absolute top-1/2 start-0 h-0.5 w-full -rotate-45 bg-fg" /> : null}
              </span>
              <span className={cx("text-small leading-tight", isSelected ? "font-semibold" : "font-normal", m.available ? "text-fg" : "text-fg-2")}>
                {m.name}
                {!m.available ? <span className="block text-micro">לא זמין כרגע</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      {overflow ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((x) => !x)}
          className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 self-start rounded-control px-1 text-body font-semibold text-fg underline decoration-1 underline-offset-[0.3em] hover:decoration-2"
        >
          {expanded ? "פחות גוונים" : (
            <>
              עוד גוונים <bdi>({materials.length - initialCount})</bdi>
            </>
          )}
          <ChevronDownIcon size={18} className={cx(expanded && "rotate-180")} />
        </button>
      ) : null}
      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : null}
      {name ? <input type="hidden" name={name} value={selected ?? ""} /> : null}
    </div>
  );
}
