import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Notice } from "@/components/ui/Notice";
import { resolvePlaceholder, type PlaceholderValues } from "./placeholders";
import type { Block } from "./types";

/**
 * Typography for long Hebrew text: body 1.125rem at 1.7, at most 68 characters wide, headings in the display
 * serif, links underlined. `align="start"` sets the column against the inline start of its container (content
 * pages under a page head); the default centres it, as the legal pages expect.
 */
export function Prose({ children, align = "center", className }: { children: ReactNode; align?: "center" | "start"; className?: string }) {
  return (
    <div
      className={cx(
        "max-w-[68ch] space-y-5 text-body leading-[1.7] text-pretty text-fg",
        "[&_h3]:font-display [&_h3]:text-lead [&_h3]:leading-snug [&_h3]:font-semibold",
        "[&_strong]:font-semibold",
        align === "center" ? "mx-auto" : undefined,
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * The draft notice shown at the top of every legal page until Tamara marks the texts as approved by a lawyer
 * (settings.legal.approved, see src/content/LegalPage.tsx).
 */
export function DraftNotice() {
  return (
    <Notice tone="warning" role="note" className="mx-auto w-full max-w-[65ch]">
      טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.
    </Notice>
  );
}

const TOKEN = /\*\*(.+?)\*\*|\*([^*]+)\*|\[[^\]\n]+\]|[A-Za-z0-9][A-Za-z0-9@.\-%]*/g;
/**
 * Inside a value from settings only Latin or numeric runs are marked up. A shekel sign stays with its amount;
 * a dot, comma or hyphen belongs to the run only between two of its characters ("1,200", not the comma in "1, חדרה").
 */
const VALUE_RUN = /₪?[A-Za-z0-9](?:[A-Za-z0-9@%]|[.,\-](?=[A-Za-z0-9]))*/g;

/** A filled placeholder: plain text, never parsed for markup (it comes from the admin, not from the source). */
function valueText(value: string, key: number): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of value.matchAll(VALUE_RUN)) {
    const start = m.index ?? 0;
    if (start > last) parts.push(value.slice(last, start));
    parts.push(
      <bdi key={k++} dir="ltr">
        {m[0]}
      </bdi>,
    );
    last = start + m[0].length;
  }
  if (last < value.length) parts.push(value.slice(last));
  return (
    <span key={key} data-placeholder="filled">
      {parts}
    </span>
  );
}

/**
 * Inline markup: **bold**, *italic*, [placeholder], and Latin or numeric runs (e-mail, phone, prices, clause
 * numbers), which get a LTR bdi element. A placeholder with a value in `values` (src/content/placeholders.ts)
 * renders as that value in plain text; an unknown or empty one is kept as written, in a mark element with a
 * dashed outline, the "unconfirmed" look.
 */
export function inline(text: string, values?: PlaceholderValues): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(TOKEN)) {
    const start = m.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const whole = m[0];
    if (whole.startsWith("**")) {
      out.push(<strong key={key++}>{inline(m[1] ?? "", values)}</strong>);
    } else if (whole.startsWith("*") && whole.length > 1 && whole.endsWith("*")) {
      out.push(<em key={key++}>{inline(m[2] ?? "", values)}</em>);
    } else if (whole.startsWith("[")) {
      const value = resolvePlaceholder(whole, values);
      out.push(
        value ? (
          valueText(value, key++)
        ) : (
          <mark key={key++} className="rounded-control border border-dashed border-fg-2 bg-transparent px-1 text-fg [box-decoration-break:clone]">
            {whole}
          </mark>
        ),
      );
    } else {
      out.push(
        <bdi key={key++} dir="ltr">
          {whole}
        </bdi>,
      );
    }
    last = start + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * A table as fact rows: hairlines between rows, the row header in the text weight 600, in a region that scrolls
 * sideways when the table is wider than the column. Below 40rem each row stacks into label and value lines (the
 * column name is repeated before each value), so nothing needs to scroll on a phone.
 */
function FactTable({ head, rows, values }: { head: string[]; rows: string[][]; values?: PlaceholderValues }) {
  return (
    <div role="region" aria-label="טבלה, ניתן לגלול בצדדים" tabIndex={0} className="ui-scroll-row max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-body min-[40rem]:min-w-[32rem] max-[40rem]:block">
        <thead className="max-[40rem]:sr-only">
          <tr className="border-b border-line-strong">
            {head.map((h, j) => (
              <th key={j} scope="col" className="px-3 py-3 text-start align-bottom text-small font-semibold text-fg-2 first:ps-0">
                {inline(h, values)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-[40rem]:block">
          {rows.map((row, r) => (
            <tr key={r} className="border-b border-line max-[40rem]:block max-[40rem]:py-4">
              {row.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row" className="px-3 py-4 text-start align-top font-display text-lead leading-snug font-semibold first:ps-0 max-[40rem]:block max-[40rem]:p-0 max-[40rem]:pb-2">
                    {inline(cell, values)}
                  </th>
                ) : (
                  <td
                    key={c}
                    data-label={head[c]}
                    className="px-3 py-4 align-top max-[40rem]:grid max-[40rem]:grid-cols-[4.5rem_1fr] max-[40rem]:gap-x-3 max-[40rem]:p-0 max-[40rem]:py-1 max-[40rem]:before:font-semibold max-[40rem]:before:text-fg-2 max-[40rem]:before:content-[attr(data-label)]"
                  >
                    <span>{inline(cell, values)}</span>
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Renders a list of content blocks inside Prose. Headings are h2 and h3; the page supplies the single h1.
 * `values` fills known placeholders (src/content/placeholders.ts); without it every placeholder stays marked.
 */
export function Blocks({ blocks, values }: { blocks: Block[]; values?: PlaceholderValues }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.k) {
          case "h2":
            return (
              <h2 key={i} className="pt-6 font-display text-subtitle leading-[1.25] font-semibold text-fg">
                {inline(b.x, values)}
              </h2>
            );
          case "p":
            return <p key={i}>{inline(b.x, values)}</p>;
          case "em":
            return (
              <p key={i} className="text-fg-2">
                {inline(b.x, values)}
              </p>
            );
          case "c":
            return (
              <p key={i} className="relative ps-14">
                <span className="absolute start-0 top-0 font-semibold text-fg-2">
                  <bdi dir="ltr" className="figures">
                    {b.n}
                  </bdi>
                </span>
                {inline(b.x, values)}
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-2 ps-8 marker:text-fg-2">
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item, values)}</li>
                ))}
              </ul>
            );
          case "table":
            return <FactTable key={i} head={b.head} rows={b.rows} values={values} />;
        }
      })}
    </>
  );
}
