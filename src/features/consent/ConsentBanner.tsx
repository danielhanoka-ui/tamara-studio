"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { closeConsentSettings, consentSnapshot, decodeSnapshot, setConsent, subscribeConsent, takeOpener } from "./consent";

/**
 * Cookie and measurement banner. Wording and rules: docs/legal/05-consent-texts.md section 1.
 * - Two buttons with the same classes, in two equal grid columns: same size, same prominence.
 * - Not modal and not a focus trap: it is a labelled region at the end of the page, so tab order matches its
 *   place on screen, and focus is only moved into it when the visitor reopens it from "הגדרות פרטיות".
 * - Pinned to the top edge, so there is no layout shift when it appears and it never covers the WhatsApp
 *   button or the bottom navigation, which sit at the bottom edge. It disappears for good after a choice;
 *   a reopened banner can also be dismissed with Escape.
 */
export function ConsentBanner() {
  const snapshot = useSyncExternalStore(subscribeConsent, consentSnapshot, () => "server");
  const { choice, open } = decodeSnapshot(snapshot);
  // The admin area and the internal /dev pages are never measured, so there is nothing to ask there.
  const pathname = usePathname();
  const unmeasured = pathname.startsWith("/admin") || pathname.startsWith("/dev");
  const visible = snapshot !== "server" && (open || (choice === null && !unmeasured));
  const ref = useRef<HTMLElement>(null);
  const reopened = visible && choice !== null;

  useEffect(() => {
    if (reopened) ref.current?.focus();
  }, [reopened]);

  useEffect(() => {
    if (!reopened) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(() => closeConsentSettings());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [reopened]);

  if (!visible) return null;

  const button = buttonClasses({ variant: "secondary", size: "md", fullWidth: true, className: "px-3" });

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="פרטיות ומדידה"
      className="band-paper fixed inset-x-0 top-0 z-50 border-b border-line-strong bg-band px-[var(--gutter)] pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-fg outline-none"
    >
      <div className="mx-auto max-w-[var(--container-narrow)]">
        <p className="text-base leading-snug">
          <strong>מודדים כדי להשתפר.</strong> האתר שומר במכשיר רק מה שנחוץ לפעולתו. באישורכם נמדוד גם אילו עמודים נצפים, בלי לזהות אתכם.{" "}
          <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-[0.3em] hover:decoration-2">
            מדיניות פרטיות
          </Link>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button type="button" className={button} onClick={() => finish(() => setConsent("necessary"))}>
            רק מה שנחוץ
          </button>
          <button type="button" className={button} onClick={() => finish(() => setConsent("analytics"))}>
            מאשרים מדידה
          </button>
        </div>
      </div>
    </section>
  );
}

/** Runs the change, then puts focus back where it was before the banner was reopened. */
function finish(change: () => void) {
  change();
  const opener = takeOpener();
  if (opener instanceof HTMLElement) queueMicrotask(() => opener.focus());
}
