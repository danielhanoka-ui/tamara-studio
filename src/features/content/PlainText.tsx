import { Fragment, type ReactNode } from "react";
import { paragraphs } from "@/core/content";

/**
 * Renders the copy Tamara types in the admin. It is plain text, always: React escapes it, and nothing is read as
 * markup (no HTML, no Markdown, not the `**bold**` or `[placeholder]` marks of the legal pages in Prose.tsx).
 * Latin and numeric runs (prices, phone numbers, e-mail addresses) are isolated left-to-right, as everywhere on
 * the site (CONTRIBUTING.md rule 3).
 */

const LATIN_RUN = /[A-Za-z0-9][A-Za-z0-9@.\-%]*/g;

/** One line of text, with Latin and numeric runs in `<bdi dir="ltr">`. */
export function bidi(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(LATIN_RUN)) {
    const start = m.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    out.push(
      <bdi key={key++} dir="ltr">
        {m[0]}
      </bdi>,
    );
    last = start + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** A paragraph: single line breaks are kept as line breaks. */
export function withBreaks(text: string): ReactNode[] {
  return text.split("\n").map((line, i) => (
    <Fragment key={i}>
      {i > 0 ? <br /> : null}
      {bidi(line)}
    </Fragment>
  ));
}

/** A text as paragraphs: a blank line starts a new one. */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {paragraphs(text).map((p, i) => (
        <p key={i} className={className}>
          {withBreaks(p)}
        </p>
      ))}
    </>
  );
}
