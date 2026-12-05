import { describe, expect, it } from "vitest";
import { answeredFaq, changedContentFields, contentOverrides, defaultContent, isDefaultField, lines, mergePageContent, paragraphs } from "@/core/content";
import { AboutContent, CareContent, ContentPage, contentSchemas, FaqContent, HomeContent, plainText } from "@/core/schemas";

describe("content schemas", () => {
  it("accept every shipped default", () => {
    for (const page of ContentPage.options) expect(contentSchemas[page].safeParse(defaultContent[page]).success, page).toBe(true);
  });

  it("keep text plain: unify line endings, drop controls and direction overrides, trim, collapse blank lines", () => {
    expect(plainText(100).parse("  שלום\r\nעולם‮\u0007\n\n\n\nסוף  ")).toBe("שלום\nעולם\n\nסוף");
    // Markup characters are just text: nothing is stripped or interpreted.
    expect(plainText(100).parse("<b>**לא מודגש**</b> [x]")).toBe("<b>**לא מודגש**</b> [x]");
  });

  it("enforce limits and required fields", () => {
    expect(HomeContent.safeParse({ ...defaultContent.home, heroTitle: "   " }).success).toBe(false);
    expect(HomeContent.safeParse({ ...defaultContent.home, heroTitle: "א\nב\nג\nד" }).success).toBe(false);
    expect(HomeContent.safeParse({ ...defaultContent.home, heroOffer: "א".repeat(141) }).success).toBe(false);
    expect(HomeContent.safeParse({ ...defaultContent.home, meetClosing: "" }).success).toBe(true);
    expect(AboutContent.safeParse({ ...defaultContent.about, story: "א".repeat(2001) }).success).toBe(false);
    expect(AboutContent.safeParse({ ...defaultContent.about, materials: Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, name: "x", text: "" })) }).success).toBe(false);
    expect(CareContent.safeParse({ ...defaultContent.care, rows: [] }).success).toBe(true);
  });

  it("FAQ: a question is required, an answer is not; ids are safe and unique", () => {
    expect(FaqContent.safeParse({ items: [{ id: "a", question: "שאלה?", answer: "" }] }).success).toBe(true);
    expect(FaqContent.safeParse({ items: [{ id: "a", question: " ", answer: "תשובה" }] }).success).toBe(false);
    expect(FaqContent.safeParse({ items: [{ id: "a/b", question: "ש", answer: "" }] }).success).toBe(false);
    expect(FaqContent.safeParse({ items: [{ id: "a", question: "ש", answer: "" }, { id: "a", question: "ש2", answer: "" }] }).success).toBe(false);
  });
});

describe("mergePageContent", () => {
  it("shows the defaults for a missing document", () => {
    for (const page of ContentPage.options) expect(mergePageContent(page, undefined)).toEqual({ content: defaultContent[page], invalid: [] });
  });

  it("takes stored fields that validate and keeps the default for the rest", () => {
    const { content, invalid } = mergePageContent("about", { story: "  סיפור חדש.\n\nפסקה שנייה.  ", updatedAt: "2026-12-01T00:00:00.000Z" });
    expect(content.story).toBe("סיפור חדש.\n\nפסקה שנייה.");
    expect(content.materials).toEqual(defaultContent.about.materials);
    expect(invalid).toEqual([]);
    expect(content).not.toHaveProperty("updatedAt");
  });

  it("falls back field by field when a stored field is invalid, and names it", () => {
    const { content, invalid } = mergePageContent("home", { heroTitle: 42, heroOffer: "הצעה חדשה" });
    expect(content.heroTitle).toBe(defaultContent.home.heroTitle);
    expect(content.heroOffer).toBe("הצעה חדשה");
    expect(invalid).toEqual(["heroTitle"]);
  });

  it("keeps a stored empty list (Tamara removed every item)", () => {
    expect(mergePageContent("faq", { items: [] }).content.items).toEqual([]);
    expect(mergePageContent("care", "not an object").content).toEqual(defaultContent.care);
  });
});

describe("what is stored", () => {
  it("only the fields that differ from the defaults; a field put back is dropped", () => {
    expect(contentOverrides("home", defaultContent.home)).toEqual({});
    expect(contentOverrides("home", { ...defaultContent.home, heroOffer: "חדש" })).toEqual({ heroOffer: "חדש" });
    const items = [{ id: "x", question: "ש?", answer: "ת." }];
    expect(contentOverrides("faq", { items })).toEqual({ items });
  });

  it("names changed fields and tells defaults apart", () => {
    expect(changedContentFields("care", defaultContent.care, { ...defaultContent.care, foodContact: "אחר" })).toEqual(["foodContact"]);
    expect(isDefaultField("care", "foodContact", defaultContent.care.foodContact)).toBe(true);
    expect(isDefaultField("care", "foodContact", "אחר")).toBe(false);
  });
});

describe("FAQ shown on the site", () => {
  it("only answered questions, in order", () => {
    const items = [
      { id: "1", question: "א?", answer: "כן." },
      { id: "2", question: "ב?", answer: "" },
      { id: "3", question: "ג?", answer: "   " },
      { id: "4", question: "ד?", answer: "לא." },
    ];
    expect(answeredFaq(items).map((i) => i.id)).toEqual(["1", "4"]);
  });

  it("the shipped FAQ shows the three answered questions the home page had", () => {
    expect(answeredFaq(defaultContent.faq.items).map((i) => i.question)).toEqual(["כמה זמן לוקח להכין פריט?", "אפשר לבחור כל גוון?", "אפשר להוסיף שם או הקדשה?"]);
    expect(defaultContent.faq.items).toHaveLength(12);
  });
});

describe("paragraphs and lines", () => {
  it("splits on blank lines and keeps single breaks inside a paragraph", () => {
    expect(paragraphs("א\nב\n\n  \nג\r\n\r\nד ")).toEqual(["א\nב", "ג", "ד"]);
    expect(paragraphs("  ")).toEqual([]);
  });

  it("lines drops empty ones", () => {
    expect(lines(defaultContent.home.heroTitle)).toEqual(["עיצוב לבית, ביציקת יד.", "בגוונים שלך."]);
    expect(lines("א\n\nב ")).toEqual(["א", "ב"]);
  });
});
