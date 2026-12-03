"use client";

import { useState } from "react";
import { cx } from "./cx";
import { HeartIcon } from "./icons";

export type HeartToggleProps = {
  /** Controlled state. Leave undefined and use `defaultPressed` for an uncontrolled heart. */
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** Accessible name, e.g. "לשמור ברשימה: מגש אפוקסי עגול". The pressed state is announced separately. */
  label: string;
  /**
   * `floating` sits on a plate: an opaque paper square with a hairline, dark ink heart.
   * `plain` sits on a ground (the sticky bar): the ground's outline, the ground's text colour.
   */
  appearance?: "floating" | "plain";
  className?: string;
};

/** Save-to-list heart. A real toggle button (aria-pressed); the filled shape, not colour, shows the state. */
export function HeartToggle({ pressed, defaultPressed = false, onPressedChange, label, appearance = "floating", className }: HeartToggleProps) {
  const [inner, setInner] = useState(defaultPressed);
  const on = pressed ?? inner;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={() => {
        const next = !on;
        if (pressed === undefined) setInner(next);
        onPressedChange?.(next);
      }}
      className={cx(
        "inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-control",
        appearance === "floating" ? "border border-ink/25 bg-paper text-ink hover:border-ink" : "border-[1.5px] border-outline bg-transparent text-fg hover:bg-line",
        className,
      )}
    >
      <HeartIcon filled={on} size={22} />
    </button>
  );
}
