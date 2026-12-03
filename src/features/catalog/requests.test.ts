import { describe, expect, it } from "vitest";
import { buildInquiryMessage } from "@/core/whatsapp";
import { clampQty, customRequestItem, displayDate, eventRequestItem, occasionLabel } from "@/features/catalog/requests";

describe("custom and events requests", () => {
  it("turns the custom answers into one item, leaving empty answers out", () => {
    const item = customRequestItem({ kind: "מגש", occasion: "חתונה", qty: 2, color: "כחול ים", dedication: "דנה ואורי", targetDate: "2027-03-01", note: "" });
    expect(item).toEqual({
      productName: "הזמנה אישית",
      choices: { מה: "מגש", אירוע: "חתונה", גוון: "כחול ים", הקדשה: "״דנה ואורי״", "תאריך יעד": "1.3.2027" },
      qty: 2,
    });
    expect(buildInquiryMessage([item], "TM-4K7Q", "https://x.test")).toBe(
      "היי תמרה 😊\nראיתי באתר: הזמנה אישית × 2\nמה: מגש · אירוע: חתונה · גוון: כחול ים · הקדשה: ״דנה ואורי״ · תאריך יעד: 1.3.2027\nhttps://x.test/i/TM-4K7Q",
    );
  });

  it("turns the events form into one item with quantity and budget", () => {
    expect(eventRequestItem({ eventType: "חתונה", qty: 120, date: "2027-06-10", budget: "45" })).toEqual({
      productName: "הזמנה לאירוע",
      choices: { "סוג האירוע": "חתונה", תאריך: "10.6.2027", "תקציב לפריט": "עד ₪45" },
      qty: 120,
    });
    expect(eventRequestItem({ eventType: "אחר", qty: 0, budget: "abc" }).choices).toEqual({ "סוג האירוע": "אחר" });
  });

  it("keeps quantities sane and dates readable", () => {
    expect(clampQty("5000")).toBe(1000);
    expect(clampQty("-3")).toBe(1);
    expect(clampQty("7.8")).toBe(7);
    expect(displayDate("nope")).toBe("");
    expect(occasionLabel("birth")).toBe("לידה");
    expect(occasionLabel("x")).toBeUndefined();
  });
});
