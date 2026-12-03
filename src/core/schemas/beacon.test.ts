import { describe, expect, it } from "vitest";
import { InquiryBeacon, InquiryToken } from "@/core/schemas";

const TOKEN = "TM-4K7Q-8C2XQ9HJ3MRT6WVPZB";
const base = { token: TOKEN, items: [{ productName: "הזמנה אישית", choices: {}, qty: 1 }] };

describe("InquiryBeacon", () => {
  it("accepts the custom-order and events sources with a note, a target date and a quantity", () => {
    for (const source of ["custom", "events"] as const) {
      const r = InquiryBeacon.safeParse({ ...base, source, note: "מתנות לאורחים", targetDate: "2027-05-20", items: [{ ...base.items[0], qty: 120 }] });
      expect(r.success).toBe(true);
    }
  });

  it("keeps product, simulation and list beacons free of notes and dates", () => {
    expect(InquiryBeacon.safeParse({ ...base, source: "product" }).success).toBe(true);
    expect(InquiryBeacon.safeParse({ ...base, source: "product", note: "x" }).success).toBe(false);
    expect(InquiryBeacon.safeParse({ ...base, source: "list", targetDate: "2027-05-20" }).success).toBe(false);
  });

  it("rejects sources the browser may not claim, bad dates and oversized notes", () => {
    expect(InquiryBeacon.safeParse({ ...base, source: "manual" }).success).toBe(false);
    expect(InquiryBeacon.safeParse({ ...base, source: "custom", targetDate: "20.5.2027" }).success).toBe(false);
    expect(InquiryBeacon.safeParse({ ...base, source: "custom", note: "א".repeat(1001) }).success).toBe(false);
    expect(InquiryBeacon.safeParse({ ...base, source: "custom", note: "   " }).success).toBe(false);
  });

  it("needs the full unguessable token, not just the short code", () => {
    expect(InquiryBeacon.safeParse({ ...base, source: "product" }).success).toBe(true);
    const { token: _t, ...noToken } = base;
    expect(InquiryBeacon.safeParse({ ...noToken, code: "TM-4K7Q", source: "product" }).success).toBe(false);
    for (const bad of ["TM-4K7Q", "TM-4K7Q-8C2XQ9HJ3MRT6WVPZ", "TM-4K7Q-8C2XQ9HJ3MRT6WVPZBB", "TM-4K7Q-8C2XQ9HJ3MRT6WVPZ0", "tm-4k7q-8c2xq9hj3mrt6wvpzb"]) {
      expect(InquiryToken.safeParse(bad).success, bad).toBe(false);
    }
  });

  it("still carries no identity fields", () => {
    const r = InquiryBeacon.safeParse({ ...base, source: "custom", contact: { name: "x", phone: "050" } });
    expect(r.success && "contact" in r.data).toBe(false);
  });
});
