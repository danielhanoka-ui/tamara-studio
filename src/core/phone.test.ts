import { describe, expect, it } from "vitest";
import { formatPhoneForDisplay, normalizePhone, phoneSearchKey } from "./phone";

describe("normalizePhone", () => {
  it("reads local Israeli mobile numbers in any spacing", () => {
    expect(normalizePhone("0521234567")).toBe("+972521234567");
    expect(normalizePhone("052-1234567")).toBe("+972521234567");
    expect(normalizePhone(" 052 123 4567 ")).toBe("+972521234567");
    expect(normalizePhone("(052) 123-45-67")).toBe("+972521234567");
    expect(normalizePhone("521234567")).toBe("+972521234567");
  });

  it("reads international forms of Israeli numbers", () => {
    expect(normalizePhone("+972521234567")).toBe("+972521234567");
    expect(normalizePhone("+972 52-123-4567")).toBe("+972521234567");
    expect(normalizePhone("972521234567")).toBe("+972521234567");
    expect(normalizePhone("00972521234567")).toBe("+972521234567");
    expect(normalizePhone("+972 052 1234567")).toBe("+972521234567");
  });

  it("reads landlines and VoIP numbers", () => {
    expect(normalizePhone("04-6234567")).toBe("+97246234567");
    expect(normalizePhone("02 5551234")).toBe("+97225551234");
    expect(normalizePhone("077-1234567")).toBe("+972771234567");
  });

  it("ignores direction marks pasted from WhatsApp", () => {
    expect(normalizePhone("‏+972 52-123-4567‎")).toBe("+972521234567");
  });

  it("keeps other countries' numbers as given", () => {
    expect(normalizePhone("+1 (415) 555-2671")).toBe("+14155552671");
    expect(normalizePhone("0044 20 7946 0958")).toBe("+442079460958");
  });

  it("refuses what is not a phone number", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
    expect(normalizePhone("052-123")).toBeNull();
    expect(normalizePhone("05212345679")).toBeNull();
    expect(normalizePhone("0621234567")).toBeNull();
    expect(normalizePhone("+972 12345")).toBeNull();
    expect(normalizePhone("+12")).toBeNull();
  });

  it("produces what the Customer schema accepts", () => {
    expect(normalizePhone("052-1234567")).toMatch(/^\+[1-9]\d{7,14}$/);
  });
});

describe("formatPhoneForDisplay", () => {
  it("shows Israeli numbers the local way", () => {
    expect(formatPhoneForDisplay("+972521234567")).toBe("052-1234567");
    expect(formatPhoneForDisplay("+97246234567")).toBe("04-6234567");
    expect(formatPhoneForDisplay("+14155552671")).toBe("+14155552671");
  });
});

describe("phoneSearchKey", () => {
  it("matches local and international typing", () => {
    expect(phoneSearchKey("+972521234567")).toBe("521234567");
    expect(phoneSearchKey("052-123")).toBe("52123");
    expect("521234567".includes(phoneSearchKey("0521"))).toBe(true);
  });
});
