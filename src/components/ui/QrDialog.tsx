"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "./Button";
import { CloseIcon } from "./icons";
import { QrCode } from "./QrCode";
import "./ui.css";

export type QrDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The URL the phone should open, e.g. the wa.me link with the prepared message. */
  url: string;
  title?: string;
  description?: ReactNode;
  /** "להמשיך ב־WhatsApp Web": where the desktop fallback goes. Omit to hide it. */
  webHref?: string;
  webLabel?: string;
  /** Extra content under the code (e.g. the inquiry code). */
  children?: ReactNode;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Desktop step of the WhatsApp hand-off: a modal with a QR code to continue on the phone. Native <dialog> with
 * showModal(): the rest of the page is inert, Escape closes, focus is kept inside (Tab wraps) and returns to the
 * control that opened it.
 */
export function QrDialog({
  open,
  onOpenChange,
  url,
  title = "להמשיך בטלפון",
  description = "סורקים את הקוד במצלמה של הטלפון, וההודעה נפתחת בוואטסאפ, מוכנה לשליחה.",
  webHref,
  webLabel = "להמשיך ב־WhatsApp Web",
  children,
}: QrDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const uid = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function onClose() {
    onOpenChange(false);
    const target = returnTo.current;
    returnTo.current = null;
    if (target?.isConnected) target.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.key !== "Tab" || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${uid}-title`}
      aria-describedby={`${uid}-desc`}
      onClose={onClose}
      onKeyDown={onKeyDown}
      // A click on the backdrop lands on the <dialog> itself; clicks inside land on the panel.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="ui-dialog band-paper m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,26rem)] overflow-y-auto border-t-[3px] border-fg p-0 text-fg"
    >
      <div className="flex flex-col items-center gap-4 px-6 pt-5 pb-6 text-center">
        <div className="flex w-full justify-end">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="סגירה"
            className="-me-2 inline-flex size-12 cursor-pointer items-center justify-center rounded-control text-fg hover:bg-line"
          >
            <CloseIcon size={22} />
          </button>
        </div>
        <h2 id={`${uid}-title`} className="-mt-6 font-display text-subtitle leading-tight font-bold">
          {title}
        </h2>
        <p id={`${uid}-desc`} className="max-w-[30ch] text-body text-fg-2">
          {description}
        </p>
        <div className="border border-line p-3">
          <QrCode value={url} size={208} />
        </div>
        {children}
        {webHref ? (
          <Button href={webHref} variant="secondary" size="sm" target="_blank" rel="noopener noreferrer">
            <bdi>{webLabel}</bdi>
          </Button>
        ) : null}
      </div>
    </dialog>
  );
}
