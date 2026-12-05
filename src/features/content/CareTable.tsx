import type { CareRow } from "@/core/schemas";
import { bidi } from "./PlainText";

/** The column heads of the care table: structure, not copy, so they are not edited in the admin. */
export const careHead = ["חומר", "כן", "לא"] as const;

/**
 * The care table as fact rows, set like the tables of the content pages (FactTable in src/content/Prose.tsx):
 * hairlines between rows, the material as the row header, and below 40rem each row stacks into label and value
 * lines. Its cells are Tamara's plain text, so they are rendered without the legal pages' inline markup.
 */
export function CareTable({ rows }: { rows: readonly CareRow[] }) {
  return (
    <div role="region" aria-label="טבלה, ניתן לגלול בצדדים" tabIndex={0} className="ui-scroll-row max-w-full overflow-x-auto">
      <table className="w-full border-collapse text-body min-[40rem]:min-w-[32rem] max-[40rem]:block">
        <thead className="max-[40rem]:sr-only">
          <tr className="border-b border-line-strong">
            {careHead.map((h) => (
              <th key={h} scope="col" className="px-3 py-3 text-start align-bottom text-small font-semibold text-fg-2 first:ps-0">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-[40rem]:block">
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line max-[40rem]:block max-[40rem]:py-4">
              <th scope="row" className="px-3 py-4 text-start align-top font-display text-lead leading-snug font-semibold first:ps-0 max-[40rem]:block max-[40rem]:p-0 max-[40rem]:pb-2">
                {bidi(row.material)}
              </th>
              {[row.yes, row.no].map((cell, c) => (
                <td
                  key={c}
                  data-label={careHead[c + 1]}
                  className="px-3 py-4 align-top max-[40rem]:grid max-[40rem]:grid-cols-[4.5rem_1fr] max-[40rem]:gap-x-3 max-[40rem]:p-0 max-[40rem]:py-1 max-[40rem]:before:font-semibold max-[40rem]:before:text-fg-2 max-[40rem]:before:content-[attr(data-label)]"
                >
                  <span>{bidi(cell)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
