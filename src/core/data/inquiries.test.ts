import { describe, expect, it } from "vitest";
import { initialInquiryStatus, isShareable, sameBeaconContent } from "@/core/data";
import type { InquiryBeacon } from "@/core/schemas";

const beacon: InquiryBeacon = {
  token: "TM-4K7Q-8C2XQ9HJ3MRT6WVPZB",
  source: "product",
  device: "mobile",
  items: [{ productId: "round-tray", productName: "מגש אפוקסי עגול", productSlug: "round-epoxy-tray", choices: { גוון: "כחול ים" }, qty: 1 }],
};

describe("sameBeaconContent", () => {
  it("treats a resend of the same inquiry as the same, whatever the device or campaign", () => {
    const stored = { code: "TM-4K7Q", status: "in_talk", source: "product", items: beacon.items, device: "desktop", createdAt: "x" };
    expect(sameBeaconContent(stored, beacon)).toBe(true);
    expect(sameBeaconContent(stored, { ...beacon, utm: { utm_source: "ig" } })).toBe(true);
  });

  it("treats different items, source, note or date as a different inquiry", () => {
    const stored = { source: "product", items: beacon.items };
    expect(sameBeaconContent(stored, { ...beacon, items: [{ productName: "פריט אחר", choices: {}, qty: 1 }] })).toBe(false);
    expect(sameBeaconContent(stored, { ...beacon, source: "list" })).toBe(false);
    expect(sameBeaconContent({ ...stored, source: "custom" }, { ...beacon, source: "custom", note: "x" })).toBe(false);
    expect(sameBeaconContent(undefined, beacon)).toBe(false);
  });
});

describe("initialInquiryStatus", () => {
  it("stores form requests as new and WhatsApp clicks as opened_whatsapp (docs/05 section 5.3)", () => {
    expect(initialInquiryStatus("custom")).toBe("new");
    expect(initialInquiryStatus("events")).toBe("new");
    for (const s of ["product", "sim", "list"] as const) expect(initialInquiryStatus(s)).toBe("opened_whatsapp");
  });
});

describe("isShareable", () => {
  it("gives no public page to an inquiry Tamara typed in", () => {
    expect(isShareable({ source: "manual" })).toBe(false);
    for (const s of ["product", "sim", "list", "custom", "events"] as const) expect(isShareable({ source: s })).toBe(true);
  });
});
