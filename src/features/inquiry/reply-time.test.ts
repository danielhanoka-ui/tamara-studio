import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/core/defaults";
import { jerusalemTime, pickReplySettings, replyLine, type ReplySettings } from "@/features/inquiry/reply-time";

// Default hours: Sunday–Thursday 09:00–20:00, Friday 09:00–13:00, Saturday closed.
const base: ReplySettings = pickReplySettings(defaultSettings);
// November 2026 is winter time in Israel (UTC+2); July is summer time (UTC+3).
const at = (local: string, offset = "+02:00") => new Date(`${local}${offset}`);

describe("jerusalemTime", () => {
  it("reads weekday, minutes and date in Asia/Jerusalem regardless of the host zone", () => {
    expect(jerusalemTime(new Date("2026-11-29T22:30:00Z"))).toEqual({ weekday: 1, minutes: 30, date: "2026-11-30" });
    expect(jerusalemTime(new Date("2026-07-03T09:15:00Z"))).toEqual({ weekday: 5, minutes: 12 * 60 + 15, date: "2026-07-03" });
  });
});

describe("replyLine", () => {
  it("uses the reply time from settings inside opening hours", () => {
    expect(replyLine(base, at("2026-11-29T10:00:00"))).toEqual({ kind: "open", text: "בלי התחייבות. עונה אישית, בדרך כלל תוך שעתיים" });
    expect(replyLine({ ...base, replyTimeText: "בדרך כלל באותו יום" }, at("2026-11-29T19:59:00")).text).toBe(
      "בלי התחייבות. עונה אישית, בדרך כלל באותו יום",
    );
  });

  it("promises tomorrow morning after closing time, and this morning before opening", () => {
    expect(replyLine(base, at("2026-11-29T20:00:00"))).toEqual({ kind: "closed", text: "בלי התחייבות. אחזור אליכם מחר בבוקר" });
    expect(replyLine(base, at("2026-11-30T06:30:00")).text).toBe("בלי התחייבות. אחזור אליכם היום בבוקר");
  });

  it("handles summer time correctly", () => {
    // 19:30 local in July is 16:30 UTC; still open.
    expect(replyLine(base, new Date("2026-07-02T16:30:00Z")).kind).toBe("open");
    // 20:30 local is closed.
    expect(replyLine(base, new Date("2026-07-02T17:30:00Z")).kind).toBe("closed");
  });

  it("skips closed days to the next opening when Shabbat mode is off", () => {
    expect(replyLine(base, at("2026-12-04T15:00:00")).text).toBe("בלי התחייבות. אחזור אליכם ביום ראשון בבוקר");
    expect(replyLine(base, at("2026-12-05T12:00:00")).text).toBe("בלי התחייבות. אחזור אליכם מחר בבוקר");
  });

  it("says motzei Shabbat from Friday closing until Saturday evening in Shabbat mode", () => {
    const s = { ...base, shabbatMode: true };
    expect(replyLine(s, at("2026-12-04T12:59:00")).kind).toBe("open");
    expect(replyLine(s, at("2026-12-04T13:00:00"))).toEqual({ kind: "shabbat", text: "בלי התחייבות. אחזור אליכם במוצאי שבת" });
    expect(replyLine(s, at("2026-12-05T19:59:00")).kind).toBe("shabbat");
    expect(replyLine(s, at("2026-12-05T20:30:00")).text).toBe("בלי התחייבות. אחזור אליכם מחר בבוקר");
  });

  it("uses a fallback Friday start when Friday is closed", () => {
    const hours = [...base.hours];
    hours[5] = null;
    const s = { ...base, hours, shabbatMode: true };
    expect(replyLine(s, at("2026-12-04T13:59:00")).kind).toBe("closed");
    expect(replyLine(s, at("2026-12-04T14:00:00")).kind).toBe("shabbat");
  });

  it("names the afternoon when the next opening is after noon", () => {
    const hours = [...base.hours];
    hours[1] = { from: "16:00", to: "21:00" };
    expect(replyLine({ ...base, hours }, at("2026-11-29T21:00:00")).text).toBe("בלי התחייבות. אחזור אליכם מחר בצהריים");
  });

  it("shows the vacation line, with Tamara's own message when she wrote one, until the return date", () => {
    const v = { ...base, vacation: { active: true, until: "2027-03-12" } };
    expect(replyLine(v, at("2027-03-01T10:00:00"))).toEqual({ kind: "vacation", text: "הסטודיו בהפסקה עד 12.3. אפשר לכתוב לי, ואחזור כשאשוב" });
    expect(replyLine(v, at("2027-03-12T23:00:00")).kind).toBe("vacation");
    expect(replyLine(v, at("2027-03-14T10:00:00")).kind).toBe("open");
    expect(replyLine({ ...base, vacation: { active: true, message: "חוזרת אחרי החג" } }, at("2026-11-29T10:00:00")).text).toBe("חוזרת אחרי החג");
    expect(replyLine({ ...base, vacation: { active: true } }, at("2026-11-29T10:00:00")).text).toBe("הסטודיו בהפסקה. אפשר לכתוב לי, ואחזור כשאשוב");
  });

  it("vacation wins over Shabbat mode, and an all-closed week still gives a line", () => {
    const s = { ...base, shabbatMode: true, vacation: { active: true, until: "2026-12-10" } };
    expect(replyLine(s, at("2026-12-05T10:00:00")).kind).toBe("vacation");
    expect(replyLine({ ...base, hours: [null, null, null, null, null, null, null] }, at("2026-11-29T10:00:00")).text).toBe(
      "בלי התחייבות. אחזור אליכם בהקדם",
    );
  });
});
