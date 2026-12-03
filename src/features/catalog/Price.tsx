import type { ReactNode } from "react";

const AMOUNT = /(₪\d+(?:[.,]\d+)*)/;

/**
 * A price line with its amounts set as figures: every "₪…" run becomes an LTR bdi with lining, tabular
 * figures that never wrap; the Hebrew words around it ("החל מ־", ", כולל מע״מ") stay in the line's own direction.
 * The text content is exactly the string given.
 */
export function PriceText({ text }: { text: string }): ReactNode {
  return text.split(AMOUNT).map((part, i) =>
    i % 2 === 1 ? (
      <bdi key={i} dir="ltr" className="figures">
        {part}
      </bdi>
    ) : (
      part
    ),
  );
}
