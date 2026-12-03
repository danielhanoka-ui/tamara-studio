import { describe, expect, it } from "vitest";
import { capacityNotice, shortDate, todayInIsrael, vacationNotice } from "@/components/site/notices";

describe("site notices", () => {
  it("formats dates the way the studio writes them", () => {
    expect(shortDate("2027-03-12")).toBe("12.3");
    expect(todayInIsrael(new Date("2026-11-29T23:30:00Z"))).toBe("2026-11-30");
  });

  it("announces a vacation until its end date, with Tamara's own message when she wrote one", () => {
    expect(vacationNotice({ vacation: { active: false } })).toBeNull();
    expect(vacationNotice({ vacation: { active: true, until: "2027-03-12" } }, "2027-03-01")).toBe("הסטודיו בהפסקה עד 12.3. אפשר לכתוב לי, ואחזור כשאשוב");
    expect(vacationNotice({ vacation: { active: true, until: "2027-03-12" } }, "2027-03-13")).toBeNull();
    expect(vacationNotice({ vacation: { active: true, message: "חוזרת אחרי החג" } }, "2027-03-01")).toBe("חוזרת אחרי החג");
  });

  it("states the monthly capacity only when Tamara set one", () => {
    expect(capacityNotice({ monthlyCapacity: null })).toBeNull();
    expect(capacityNotice({ monthlyCapacity: 8 })).toContain("עד 8 הזמנות אישיות בחודש");
  });
});
