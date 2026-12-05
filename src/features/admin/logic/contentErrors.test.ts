import { describe, expect, it } from "vitest";
import { defaultContent } from "@/core/content";
import { moveItem } from "../screens/content/ListEditor";
import { contentErrors, contentFieldId } from "./contentErrors";

describe("contentErrors", () => {
  it("is empty for the shipped copy", () => {
    expect(contentErrors(defaultContent)).toEqual([]);
  });

  it("points at the field to fix, inside lists by item id", () => {
    const content = {
      ...defaultContent,
      home: { ...defaultContent.home, heroTitle: "", heroOffer: "א".repeat(141) },
      faq: { items: [...defaultContent.faq.items.slice(0, 2), { id: "new1", question: "  ", answer: "תשובה" }] },
    };
    expect(contentErrors(content)).toEqual([
      { page: "home", fieldId: "content-home-heroTitle", label: "דף הבית, הכותרת הראשית", message: "צריך למלא את השדה" },
      { page: "home", fieldId: "content-home-heroOffer", label: "דף הבית, המשפט שמתחת לכותרת", message: "ארוך מדי: עד 140 תווים" },
      { page: "faq", fieldId: "content-faq-items-new1-question", label: "שאלות נפוצות, שאלה 3, השאלה", message: "צריך למלא את השדה" },
    ]);
    expect(contentFieldId("faq", "items", "new1", "question")).toBe("content-faq-items-new1-question");
  });

  it("explains too many lines in the hero statement", () => {
    expect(contentErrors({ ...defaultContent, home: { ...defaultContent.home, heroTitle: "א\nב\nג\nד" } })[0]?.message).toBe("עד 3 שורות");
  });
});

describe("moveItem", () => {
  it("moves within bounds and ignores moves out of them", () => {
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  });
});
