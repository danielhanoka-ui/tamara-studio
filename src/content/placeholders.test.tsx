import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/core/defaults";
import { Settings } from "@/core/schemas";
import { accessibilityDoc } from "./accessibility";
import { deliveryDoc } from "./delivery-doc";
import {
  formatDepositPercent,
  formatLegalDate,
  formatShippingCost,
  formatShippingDays,
  isLegalDraft,
  legalDescription,
  legalSlots,
  missingPlaceholders,
  placeholderValues,
  resolvePlaceholder,
} from "./placeholders";
import { privacyDoc } from "./privacy";
import { Blocks, inline } from "./Prose";
import { returnsDoc } from "./returns";
import { termsDoc } from "./terms";
import type { Block } from "./types";

const filled: Settings = {
  ...defaultSettings,
  shipping: { cost: 30, daysText: "3–5 ימי עסקים" },
  business: { legalName: "תמרה כהן", taxId: "123456789", postalAddress: "ת.ד. 12, חדרה" },
  legal: { approved: true, depositPercent: 30, auditDate: "2026-11-20", auditorName: "נגיש בקליק", updatedDate: "2026-12-01" },
};

const html = (text: string, values?: Record<string, string>) => renderToStaticMarkup(<>{inline(text, values)}</>);

function blockTexts(blocks: Block[]): string[] {
  return blocks.flatMap((b) => (b.k === "ul" ? b.items : b.k === "table" ? [...b.head, ...b.rows.flat()] : [b.x]));
}

describe("formatting of placeholder values", () => {
  it("states the shipping cost in shekels like the product page, and 0 as free", () => {
    expect(formatShippingCost(30)).toBe("₪30");
    expect(formatShippingCost(1200)).toBe("₪1,200");
    expect(formatShippingCost(29.9)).toBe("₪29.9");
    expect(formatShippingCost(0)).toBe("ללא תשלום");
    expect(formatShippingCost(null)).toBeUndefined();
    expect(formatShippingCost(undefined)).toBeUndefined();
  });

  it("keeps free-text delivery times and completes a bare number or range", () => {
    expect(formatShippingDays("3–5 ימי עסקים")).toBe("3–5 ימי עסקים");
    expect(formatShippingDays("עד שבוע")).toBe("עד שבוע");
    expect(formatShippingDays("3-5")).toBe("3-5 ימי עסקים");
    expect(formatShippingDays(" 4 ")).toBe("4 ימי עסקים");
    expect(formatShippingDays("   ")).toBeUndefined();
    expect(formatShippingDays(undefined)).toBeUndefined();
  });

  it("writes dates in words and the deposit as a percentage", () => {
    expect(formatLegalDate("2026-12-01")).toBe("1 בדצמבר 2026");
    expect(formatLegalDate("1.12.2026")).toBeUndefined();
    expect(formatLegalDate(undefined)).toBeUndefined();
    expect(formatDepositPercent(30)).toBe("30%");
    expect(formatDepositPercent(0)).toBe("0%");
    expect(formatDepositPercent(null)).toBeUndefined();
    expect(formatDepositPercent(120)).toBeUndefined();
  });
});

describe("placeholderValues and missingPlaceholders", () => {
  it("maps every slot to its setting", () => {
    expect(placeholderValues(filled)).toEqual({
      "שם העוסק המלא": "תמרה כהן",
      "מספר עוסק מורשה": "123456789",
      "כתובת למשלוח דואר": "ת.ד. 12, חדרה",
      "עלות משלוח": "₪30",
      "ימי אספקה": "3–5 ימי עסקים",
      "שיעור מקדמה": "30%",
      "תאריך בדיקה": "20 בנובמבר 2026",
      "שם הבודק": "נגיש בקליק",
      "תאריך עדכון": "1 בדצמבר 2026",
    });
    expect(missingPlaceholders(filled)).toEqual([]);
  });

  it("leaves out empty or blank settings and lists them by their admin label", () => {
    const partly: Settings = { ...defaultSettings, business: { legalName: "  ", taxId: "123456789" }, shipping: { cost: 0 } };
    expect(placeholderValues(partly)).toEqual({ "מספר עוסק מורשה": "123456789", "עלות משלוח": "ללא תשלום" });
    expect(missingPlaceholders(partly)).toEqual([
      "שם העסק הרשום",
      "כתובת למשלוח דואר",
      "זמן משלוח",
      "שיעור מקדמה",
      "תאריך בדיקת הנגישות",
      "מי בדק את הנגישות",
      "תאריך עדכון הנוסחים",
    ]);
    expect(missingPlaceholders(defaultSettings)).toHaveLength(legalSlots.length);
  });

  it("resolves only known, filled placeholders", () => {
    const values = placeholderValues(filled);
    expect(resolvePlaceholder("[שם העוסק המלא]", values)).toBe("תמרה כהן");
    expect(resolvePlaceholder("[להשלים: תיאור הגישה]", values)).toBeUndefined();
    expect(resolvePlaceholder("[שם העוסק המלא]", {})).toBeUndefined();
    expect(resolvePlaceholder("[שם העוסק המלא]", { "שם העוסק המלא": " " })).toBeUndefined();
    expect(resolvePlaceholder("[שם העוסק המלא]", undefined)).toBeUndefined();
  });

  it("covers every placeholder in the legal texts, apart from the paragraphs still to be written", () => {
    const known = new Set(legalSlots.map((s) => s.token));
    const found = [termsDoc, privacyDoc, returnsDoc, accessibilityDoc, deliveryDoc]
      .flatMap((d) => blockTexts(d.blocks))
      .flatMap((t) => [...t.matchAll(/\[([^\]\n]+)\]/g)].map((m) => m[1]!));
    const unknown = found.filter((t) => !known.has(t));
    expect(unknown.every((t) => t.startsWith("להשלים:")), unknown.join(", ")).toBe(true);
    for (const token of known) expect(found, token).toContain(token);
  });
});

describe("Prose placeholders", () => {
  const values = placeholderValues(filled);

  it("renders a known placeholder with a value as plain text, without the dashed mark", () => {
    const out = html("מופעל על ידי [שם העוסק המלא], עוסק מורשה מס׳ [מספר עוסק מורשה].", values);
    expect(out).not.toContain("<mark");
    expect(out).not.toContain("[");
    expect(out).toContain("תמרה כהן");
    expect(out).toContain('<bdi dir="ltr">123456789</bdi>');
  });

  it("keeps an unknown placeholder marked", () => {
    const out = html("[להשלים: רכיבים שטרם הונגשו]", values);
    expect(out).toContain("<mark");
    expect(out).toContain("[להשלים: רכיבים שטרם הונגשו]");
  });

  it("keeps a known placeholder marked when its setting is empty, or when no values are given", () => {
    const empty = placeholderValues(defaultSettings);
    expect(html("עלות המשלוח: [עלות משלוח].", empty)).toContain("<mark");
    expect(html("עלות המשלוח: [עלות משלוח].")).toContain("<mark");
  });

  it("keeps the shekel sign with the amount and a comma outside the number", () => {
    expect(html("עלות המשלוח: [עלות משלוח].", values)).toContain('<bdi dir="ltr">₪30</bdi>');
    const address = html("דואר: [כתובת למשלוח דואר].", values);
    expect(address).toContain('<bdi dir="ltr">12</bdi>, חדרה');
  });

  it("does not read markup inside a value from settings", () => {
    const out = html("[שם העוסק המלא]", { "שם העוסק המלא": "**תמרה** [שם]" });
    expect(out).not.toContain("<strong");
    expect(out).not.toContain("<mark");
    expect(out).toContain("**תמרה** [שם]");
  });

  it("fills placeholders inside bold text, lists and tables", () => {
    const blocks: Block[] = [
      { k: "p", x: "**[שם העוסק המלא]**" },
      { k: "ul", items: ["דואר רשום: [כתובת למשלוח דואר]"] },
      { k: "table", head: ["שדה", "ערך"], rows: [["מקדמה", "[שיעור מקדמה]"]] },
    ];
    const out = renderToStaticMarkup(<Blocks blocks={blocks} values={values} />);
    expect(out).not.toContain("<mark");
    expect(out).toContain("<strong>");
    expect(out).toContain('<bdi dir="ltr">30%</bdi>');
  });

  it("reads correctly with the delivery wording from the settings", () => {
    const clause = deliveryDoc.blocks.find((b) => b.k === "c" && b.n === "7.3.");
    const text = renderToStaticMarkup(<Blocks blocks={[clause!]} values={values} />).replace(/<[^>]+>/g, "");
    expect(text).toContain("עלות המשלוח: ₪30. זמן אספקה משוער: 3–5 ימי עסקים, מיום המסירה לשילוח.");
    const free = placeholderValues({ ...filled, shipping: { cost: 0, daysText: "3" } });
    const freeText = renderToStaticMarkup(<Blocks blocks={[clause!]} values={free} />).replace(/<[^>]+>/g, "");
    expect(freeText).toContain("עלות המשלוח: ללא תשלום. זמן אספקה משוער: 3 ימי עסקים, מיום המסירה לשילוח.");
  });
});

describe("approval of the legal texts", () => {
  it("is a draft until the owner marks the texts approved", () => {
    expect(isLegalDraft(defaultSettings)).toBe(true);
    expect(isLegalDraft(filled)).toBe(false);
  });

  it("says draft in the meta description only while unapproved", () => {
    expect(legalDescription("התקנון ותנאי השימוש באתר.", defaultSettings)).toBe("התקנון ותנאי השימוש באתר. טיוטה, ממתינה לאישור עורך דין.");
    expect(legalDescription("התקנון ותנאי השימוש באתר.", filled)).toBe("התקנון ותנאי השימוש באתר.");
  });
});

describe("Settings schema, legal fields", () => {
  const stored = {
    replyTimeText: "בדרך כלל תוך שעתיים",
    hours: [null, null, null, null, null, null, null],
    notifications: {},
    reminders: {},
    shipping: { cost: 25 },
    business: { legalName: "תמרה" },
  };

  it("parses a settings document saved before the legal fields existed, as an unapproved draft", () => {
    const r = Settings.safeParse(stored);
    expect(r.success).toBe(true);
    expect(r.data?.legal).toEqual({ approved: false, depositPercent: null });
    expect(r.data?.business.legalName).toBe("תמרה");
  });

  it("fills defaults inside a partial legal object", () => {
    expect(Settings.parse({ ...stored, legal: { auditorName: "בודק" } }).legal).toEqual({ approved: false, depositPercent: null, auditorName: "בודק" });
  });

  it("refuses a deposit outside 0 to 100 and a malformed date", () => {
    expect(Settings.safeParse({ ...stored, legal: { depositPercent: 101 } }).success).toBe(false);
    expect(Settings.safeParse({ ...stored, legal: { depositPercent: -1 } }).success).toBe(false);
    expect(Settings.safeParse({ ...stored, legal: { auditDate: "20.11.2026" } }).success).toBe(false);
    expect(Settings.safeParse({ ...stored, legal: { depositPercent: 0, approved: true } }).success).toBe(true);
  });

  it("the defaults round-trip", () => {
    expect(Settings.parse(defaultSettings)).toEqual(defaultSettings);
  });
});
