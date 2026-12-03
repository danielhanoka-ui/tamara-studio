"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Button, cx, ErrorSummary, Notice, Tag, Title, type TagTone } from "@/components/ui";
import { useAdminData } from "../data/live";
import { BackIcon } from "./icons";

/** Classes of a list set as rows between hairlines: the list carries the top line, each row its bottom line. */
export const rowList = "flex flex-col border-t border-line";

/**
 * The summary for a form with several fields (docs/design/00 section 10, rule 6). `attempt` counts failed submits:
 * the summary takes focus once per failed submit, not each time a corrected field shortens the list. The list is
 * derived from the live values, so a field's error and its entry go as soon as the field is valid.
 */
export function FormErrors({ errors, attempt }: { errors: Array<{ fieldId: string; message: ReactNode }>; attempt: number }) {
  const [focused, setFocused] = useState(0);
  useEffect(() => {
    if (attempt <= focused || errors.length === 0) return;
    // After the summary has taken focus (its own effect runs first), stop it from taking focus again.
    queueMicrotask(() => setFocused(attempt));
  }, [attempt, focused, errors.length]);
  if (attempt === 0 || errors.length === 0) return null;
  return <ErrorSummary errors={errors} headingLevel={2} focusOnMount={attempt > focused} className="mb-6" />;
}

/** Classes that turn a secondary button into a destructive one (the error ink); `!` beats the variant's colours. */
export const dangerButton = "border-error! text-error! hover:bg-error! hover:text-paper! active:bg-error! active:text-paper!";

/** Screen title, with an optional "back" link above it and one action beside it. A hairline closes the head. */
export function PageHeader({ title, back, action, sub }: { title: ReactNode; back?: { href: string; label: string }; action?: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-2 border-b border-line-strong pb-5">
      {back ? (
        <Link href={back.href} className="-ms-2 inline-flex min-h-12 items-center gap-1 self-start px-2 font-semibold text-fg-2 underline-offset-4 hover:underline">
          <BackIcon size={20} />
          {back.label}
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <Title as="h1" working>
          {title}
        </Title>
        {action}
      </div>
      {sub ? <div className="text-fg-2">{sub}</div> : null}
    </header>
  );
}

/** Fact rows (docs/design/00 section 6.21): the label at the inline start, the value beside it, a hairline per row. */
export function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx("flex flex-col border-t border-line", className)}>{children}</dl>;
}

export function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-x-4 border-b border-line py-3">
      <dt className="text-fg-2">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** Waits for the first snapshot of every collection, so screens never flash an empty state. */
export function Ready({ children }: { children: ReactNode }) {
  const { ready } = useAdminData();
  if (!ready) {
    return (
      <p role="status" className="py-16 text-center text-fg-2">
        טוען…
      </p>
    );
  }
  return <>{children}</>;
}

/** A tappable row in a list: the whole row is the link, a hairline below. Put rows in a `rowList`. */
export function RowLink({ href, children, className, testId }: { href: string; children: ReactNode; className?: string; testId?: string }) {
  return (
    <Link
      href={href}
      data-testid={testId}
      className={cx("flex min-h-16 flex-col gap-1 border-b border-line px-1 py-3 text-fg no-underline hover:bg-raised active:bg-raised", className)}
    >
      {children}
    </Link>
  );
}

export function StatusTag({ tone, children }: { tone: TagTone; children: ReactNode }) {
  return <Tag tone={tone}>{children}</Tag>;
}

/** Nothing here yet: one sentence and one action, no picture. */
export function Empty({ message, action }: { message: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-8">
      <p className="max-w-[28ch] font-display text-subtitle leading-snug font-semibold text-balance text-fg">{message}</p>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

/** Sticky actions above the bottom navigation, for long forms. Opaque paper with one hairline. */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 -mx-4 mt-8 flex gap-3 border-t border-line-strong bg-band px-4 py-3">
      {children}
    </div>
  );
}

/** "שחזרתי את מה שהקלדת" with a way to throw the draft away. */
export function DraftNotice({ onDiscard }: { onDiscard: () => void }) {
  return (
    <Notice tone="info" role="status" className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span>החזרתי את מה שהוקלד בפעם הקודמת.</span>
        <Button variant="ghost" onClick={onDiscard} className="shrink-0">
          לבטל שינויים
        </Button>
      </div>
    </Notice>
  );
}

