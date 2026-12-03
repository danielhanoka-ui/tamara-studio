import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PriceText } from "./Price";

describe("PriceText", () => {
  it("isolates only the amount, leaving the punctuation and words in the line's direction", () => {
    expect(renderToStaticMarkup(<PriceText text="החל מ־₪180, כולל מע״מ" />)).toBe('החל מ־<bdi dir="ltr" class="figures">₪180</bdi>, כולל מע״מ');
  });

  it("keeps thousands separators inside the amount", () => {
    expect(renderToStaticMarkup(<PriceText text="₪1,200, כולל מע״מ" />)).toBe('<bdi dir="ltr" class="figures">₪1,200</bdi>, כולל מע״מ');
  });

  it("leaves a line without an amount as it is", () => {
    expect(renderToStaticMarkup(<PriceText text="מחיר לפי התאמה" />)).toBe("מחיר לפי התאמה");
  });
});
