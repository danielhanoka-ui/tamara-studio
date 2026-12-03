import { describe, expect, it } from "vitest";
import { isDemoData } from "@/core/demo";

describe("isDemoData", () => {
  it("is off by default, so the real site and the emulators use the database", () => {
    expect(isDemoData({})).toBe(false);
  });
  it("is on when asked for, and on Vercel unless switched off", () => {
    expect(isDemoData({ DEMO_DATA: "1" })).toBe(true);
    expect(isDemoData({ VERCEL: "1" })).toBe(true);
    expect(isDemoData({ VERCEL: "1", DEMO_DATA: "0" })).toBe(false);
  });
});
