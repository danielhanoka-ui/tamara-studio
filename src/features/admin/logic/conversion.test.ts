import { describe, expect, it } from "vitest";
import { customerIdFor, existingOrderFor, inquiryStatusPatch, orderIdFor } from "./conversion";
import { findInquiry } from "./status";

describe("deterministic ids for a conversion", () => {
  it("names the order after the inquiry, so converting twice names the same order", () => {
    expect(orderIdFor("TM-4K7Q-8C2XQ9HJ3MRT6WVPZB")).toBe("TM-4K7Q-8C2XQ9HJ3MRT6WVPZB");
    expect(orderIdFor("TM-4K7Q-8C2XQ9HJ3MRT6WVPZB")).toBe(orderIdFor("TM-4K7Q-8C2XQ9HJ3MRT6WVPZB"));
  });

  it("names a new customer after the E.164 digits, so one phone is one customer", () => {
    expect(customerIdFor("+972521234567")).toBe("tel-972521234567");
    expect(() => customerIdFor("+0")).toThrow();
  });

  it("finds an inquiry already converted, by status or by an order that points back", () => {
    const inquiry = { id: "TM-AAAA-X", status: "in_talk" as const };
    expect(existingOrderFor(inquiry, [])).toBeNull();
    expect(existingOrderFor(inquiry, [{ id: "old-random-id", inquiryId: "TM-AAAA-X" }])).toBe("old-random-id");
    expect(existingOrderFor({ ...inquiry, status: "won" }, [])).toBe("TM-AAAA-X");
  });
});

describe("inquiryStatusPatch", () => {
  const now = "2026-11-29T10:00:00.000Z";

  it("writes only status, time and the first reply, never the rest of a possibly stale copy", () => {
    const patch = inquiryStatusPatch({ status: "opened_whatsapp" }, "in_talk", now);
    expect(patch).toEqual({ set: { status: "in_talk", updatedAt: now, firstReplyAt: now }, remove: [] });
  });

  it("keeps an existing first reply, records a lost reason, and removes it when reopened", () => {
    expect(inquiryStatusPatch({ status: "in_talk", firstReplyAt: "x" }, "lost", now, "price")).toEqual({ set: { status: "lost", updatedAt: now, lostReason: "price" }, remove: [] });
    expect(inquiryStatusPatch({ status: "lost", firstReplyAt: "x", lostReason: "price" }, "in_talk", now)).toEqual({ set: { status: "in_talk", updatedAt: now }, remove: ["lostReason"] });
  });

  it("refuses a move the inquiry cannot make", () => {
    expect(() => inquiryStatusPatch({ status: "won" }, "in_talk", now)).toThrow();
  });
});

describe("findInquiry", () => {
  const list = [
    { id: "TM-AAAA-11111111111111111X", code: "TM-AAAA" },
    { id: "TM-BBBB-22222222222222222X", code: "TM-BBBB" },
    { id: "TM-BBBB-33333333333333333X", code: "TM-BBBB" },
    { id: "TM-CCCC", code: "TM-CCCC" },
  ];
  it("opens by document id, and by short code only when it is unambiguous", () => {
    expect(findInquiry(list, "TM-BBBB-33333333333333333X")?.id).toBe("TM-BBBB-33333333333333333X");
    expect(findInquiry(list, "tm-aaaa")?.id).toBe("TM-AAAA-11111111111111111X");
    expect(findInquiry(list, "TM-BBBB")).toBeUndefined();
    expect(findInquiry(list, "TM-CCCC")?.id).toBe("TM-CCCC");
  });
});
