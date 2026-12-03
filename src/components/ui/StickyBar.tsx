"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";

export type StickyBarProps = {
  /** The actions, e.g. a WhatsApp Button and a HeartToggle with appearance="plain". */
  children: ReactNode;
  /** Small line under the actions ("בלי התחייבות. עונה אישית, בדרך כלל תוך שעתיים"). */
  note?: ReactNode;
  /** Accessible name of the region. */
  label?: string;
  /** Render an in-flow spacer of the bar's height so the end of the page is not hidden under it. */
  withSpacer?: boolean;
  /** Hide from md up (when the page shows the same actions inline on desktop). */
  mobileOnly?: boolean;
  className?: string;
};

function isTextEntry(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  if (el instanceof HTMLInputElement) {
    return !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color", "image", "hidden"].includes(el.type);
  }
  return el instanceof HTMLSelectElement;
}

/**
 * Detects the on-screen keyboard: the visual viewport shrinks well below the layout viewport (Android,
 * iOS 15+). Where that is not reported, a focused text field on a touch-first device stands in for it.
 */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    const coarse = window.matchMedia("(pointer: coarse)");
    const update = () => {
      // Where the visual viewport is reported, it is the only signal: on Android the keyboard can be
      // closed with the back gesture while the field keeps focus, and a focus-based guess would then leave
      // the main action hidden. Focus is the fallback for browsers that do not report the viewport.
      const open = vv ? vv.height < window.innerHeight * 0.75 : coarse.matches && isTextEntry(document.activeElement);
      setOpen(open);
    };
    // On focusout the next element is not focused yet; check once it is.
    const later = () => setTimeout(update, 0);
    vv?.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", later);
    update();
    return () => {
      vv?.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", later);
    };
  }, []);
  return open;
}

/**
 * Fixed bottom action bar for the product page and the simulator: opaque paper with one hairline above, no shadow.
 * Respects the safe-area inset and slides away while the on-screen keyboard is open.
 */
export function StickyBar({ children, note, label = "פעולות", withSpacer = true, mobileOnly, className }: StickyBarProps) {
  const hidden = useKeyboardOpen();
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || !withSpacer) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [withSpacer]);

  return (
    <>
      {withSpacer ? <div aria-hidden="true" className={cx(mobileOnly && "md:hidden")} style={{ height }} /> : null}
      <div
        ref={ref}
        role="region"
        aria-label={label}
        data-hidden={hidden || undefined}
        className={cx(
          "band-paper fixed inset-x-0 bottom-0 z-40 border-t border-line",
          "pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          "transition-[transform,visibility] duration-(--t) ease-print",
          hidden ? "invisible translate-y-full" : "visible translate-y-0",
          mobileOnly && "md:hidden",
          className,
        )}
        // Safe-area insets are physical (the notch is on a physical side), so these stay physical too.
        style={{ paddingLeft: "max(1rem, env(safe-area-inset-left))", paddingRight: "max(1rem, env(safe-area-inset-right))" }}
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">{children}</div>
        {note ? <p className="mx-auto mt-1.5 max-w-xl text-center text-micro leading-snug text-fg-2">{note}</p> : null}
      </div>
    </>
  );
}
