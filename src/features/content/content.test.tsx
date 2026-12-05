import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultContent } from "@/core/content";
import { CareTable } from "./CareTable";
import { faqPage } from "./faq";
import { Paragraphs } from "./PlainText";

describe("Paragraphs", () => {
  it("renders Tamara's text as plain text: escaped, no markup, Latin and numbers isolated", () => {
    const html = renderToStaticMarkup(<Paragraphs text={"<script>alert(1)</script> **לא מודגש** [x]\nשורה שנייה, 050-1234567\n\nפסקה"} />);
    expect(html).toBe(
      '<p>&lt;<bdi dir="ltr">script</bdi>&gt;<bdi dir="ltr">alert</bdi>(<bdi dir="ltr">1</bdi>)&lt;/<bdi dir="ltr">script</bdi>&gt; **לא מודגש** [<bdi dir="ltr">x</bdi>]<br/>שורה שנייה, <bdi dir="ltr">050-1234567</bdi></p><p>פסקה</p>',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<strong");
    expect(html).not.toContain("<mark");
  });
});

describe("CareTable", () => {
  it("renders the shipped rows with the column heads", () => {
    const html = renderToStaticMarkup(<CareTable rows={defaultContent.care.rows} />);
    for (const text of ["חומר", "אפוקסי", "ניגוב במטלית לחה ורכה", "גבס", "השריה במים, הנחה בחוץ, נפילה"]) expect(html).toContain(text);
  });
});

describe("faqPage", () => {
  it("shows and marks up only answered questions", () => {
    const { answered, jsonLd } = faqPage([
      { id: "a", question: "שאלה עם תשובה?", answer: "כן." },
      { id: "b", question: "שאלה בלי תשובה?", answer: "" },
    ]);
    expect(answered.map((q) => q.id)).toEqual(["a"]);
    expect(jsonLd).toMatchObject({
      "@type": "FAQPage",
      mainEntity: [{ "@type": "Question", name: "שאלה עם תשובה?", acceptedAnswer: { "@type": "Answer", text: "כן." } }],
    });
  });

  it("has no structured data when nothing is answered", () => {
    expect(faqPage([{ id: "b", question: "?", answer: " " }])).toEqual({ answered: [], jsonLd: null });
  });
});
