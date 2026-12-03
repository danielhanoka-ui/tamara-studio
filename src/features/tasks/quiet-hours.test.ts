import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/core/defaults";
import { checkQuietTime, getIsraelClock, isQuietTime, israelDateString, isWithinTimeWindow, parseTimeToMinutes } from "./quiet-hours";

describe("quiet-hours", () => {
  describe("parseTimeToMinutes", () => {
    it("parses valid HH:MM strings", () => {
      expect(parseTimeToMinutes("00:00")).toBe(0);
      expect(parseTimeToMinutes("08:30")).toBe(510);
      expect(parseTimeToMinutes("21:00")).toBe(1260);
      expect(parseTimeToMinutes("23:59")).toBe(1439);
    });

    it("returns null for malformed inputs", () => {
      expect(parseTimeToMinutes("24:00")).toBeNull();
      expect(parseTimeToMinutes("12:60")).toBeNull();
      expect(parseTimeToMinutes("nope")).toBeNull();
    });
  });

  describe("isWithinTimeWindow", () => {
    it("handles overnight windows (21:00..08:00)", () => {
      const from = 21 * 60;
      const to = 8 * 60;
      expect(isWithinTimeWindow(21 * 60, from, to)).toBe(true);
      expect(isWithinTimeWindow(23 * 60 + 30, from, to)).toBe(true);
      expect(isWithinTimeWindow(0, from, to)).toBe(true);
      expect(isWithinTimeWindow(7 * 60 + 59, from, to)).toBe(true);
      expect(isWithinTimeWindow(8 * 60, from, to)).toBe(false);
      expect(isWithinTimeWindow(14 * 60, from, to)).toBe(false);
    });

    it("handles same-day windows (13:00..15:00)", () => {
      const from = 13 * 60;
      const to = 15 * 60;
      expect(isWithinTimeWindow(13 * 60, from, to)).toBe(true);
      expect(isWithinTimeWindow(14 * 60 + 59, from, to)).toBe(true);
      expect(isWithinTimeWindow(15 * 60, from, to)).toBe(false);
      expect(isWithinTimeWindow(12 * 60, from, to)).toBe(false);
    });

    it("returns false when start equals end", () => {
      expect(isWithinTimeWindow(600, 600, 600)).toBe(false);
    });
  });

  describe("getIsraelClock", () => {
    it("converts winter UTC (UTC+2) accurately including midnight", () => {
      // 2026-01-14 is Wednesday; 22:00 UTC = 2026-01-15 00:00 in Asia/Jerusalem (Thursday)
      const clock = getIsraelClock(new Date("2026-01-14T22:00:00.000Z"));
      expect(clock).toEqual({ weekday: 4, minutes: 0, dateIso: "2026-01-15" });
      expect(israelDateString(new Date("2026-01-14T22:00:00.000Z"))).toBe("2026-01-15");
    });

    it("converts summer DST UTC (UTC+3) accurately", () => {
      // 2026-07-15 is Wednesday; 07:30 UTC = 10:30 in Asia/Jerusalem
      const clock = getIsraelClock(new Date("2026-07-15T07:30:00.000Z"));
      expect(clock).toEqual({ weekday: 3, minutes: 10 * 60 + 30, dateIso: "2026-07-15" });
    });
  });

  describe("checkQuietTime", () => {
    const base = {
      shabbatMode: false,
      notifications: { ...defaultSettings.notifications, quietFrom: "21:00", quietTo: "08:00" },
    };

    it("allows daytime weekday runs", () => {
      // Wednesday 2026-01-14 10:00 IST (08:00 UTC)
      const res = checkQuietTime(base, new Date("2026-01-14T08:00:00.000Z"));
      expect(res.quiet).toBe(false);
      expect(isQuietTime(base, new Date("2026-01-14T08:00:00.000Z"))).toBe(false);
    });

    it("pauses during overnight quiet hours", () => {
      // Wednesday 2026-01-14 22:30 IST (20:30 UTC)
      const res = checkQuietTime(base, new Date("2026-01-14T20:30:00.000Z"));
      expect(res.quiet).toBe(true);
      if (res.quiet) expect(res.reason).toBe("quiet_hours");
    });

    it("pauses on Friday afternoon and Saturday when shabbatMode is enabled", () => {
      const shabbat = { ...base, shabbatMode: true };
      // Friday 2026-01-16 15:30 IST (13:30 UTC) -> not yet Shabbat
      expect(checkQuietTime(shabbat, new Date("2026-01-16T13:30:00.000Z")).quiet).toBe(false);
      // Friday 2026-01-16 16:00 IST (14:00 UTC) -> Shabbat
      const fri = checkQuietTime(shabbat, new Date("2026-01-16T14:00:00.000Z"));
      expect(fri.quiet).toBe(true);
      if (fri.quiet) expect(fri.reason).toBe("shabbat");
      // Saturday 2026-01-17 12:00 IST (10:00 UTC) -> Shabbat
      const sat = checkQuietTime(shabbat, new Date("2026-01-17T10:00:00.000Z"));
      expect(sat.quiet).toBe(true);
      if (sat.quiet) expect(sat.reason).toBe("shabbat");
      // Saturday 2026-01-17 20:35 IST (18:35 UTC) -> after Shabbat, before 21:00 quiet hours
      expect(checkQuietTime(shabbat, new Date("2026-01-17T18:35:00.000Z")).quiet).toBe(false);
    });

    it("does not pause on Saturday daytime when shabbatMode is disabled", () => {
      // Saturday 2026-01-17 12:00 IST (10:00 UTC)
      expect(checkQuietTime(base, new Date("2026-01-17T10:00:00.000Z")).quiet).toBe(false);
    });
  });
});
