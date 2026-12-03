"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

/**
 * A modal panel on the native <dialog>: focus moves in and is trapped, Escape closes, focus returns to
 * the opener. A bottom sheet on phones, centred on wider screens. Interim until the design system ships
 * its own dialog.
 */
export function Sheet({ open, onClose, titleId, children }: { open: boolean; onClose: () => void; titleId: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  /** Set when this component closes the dialog itself, so that `close` event is not taken as the visitor's. */
  const selfClosed = useRef(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) {
      selfClosed.current = true;
      d.close();
    }
    // Closing (rather than just unmounting) hands focus back to the button that opened it. In development
    // StrictMode runs this cleanup and the effect again right away; the flag keeps that from dismissing.
    return () => {
      if (d.open) {
        selfClosed.current = true;
        d.close();
      }
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (selfClosed.current) {
          selfClosed.current = false;
          return;
        }
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ui-dialog band-paper mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-md overflow-y-auto border-t-[3px] border-fg bg-band p-0 text-fg sm:mb-auto"
    >
      <div className="flex flex-col gap-4 px-6 pt-6 pb-5">
        {children}
        <Button variant="ghost" onClick={onClose} className="self-center">
          סגירה
        </Button>
      </div>
    </dialog>
  );
}
