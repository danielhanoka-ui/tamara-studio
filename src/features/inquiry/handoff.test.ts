import { describe, expect, it } from "vitest";
import { InquiryBeacon } from "@/core/schemas";
import { buildBeacon, detectDevice, handoffMode, utmFromSearch } from "@/features/inquiry/handoff";

const UA = {
  pixel: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
  androidTablet: "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Chrome/130.0 Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36",
  instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0.0",
};

describe("detectDevice", () => {
  it("tells phones, tablets and computers apart, including iPadOS posing as a Mac", () => {
    expect(detectDevice(UA.pixel)).toBe("mobile");
    expect(detectDevice(UA.iphone)).toBe("mobile");
    expect(detectDevice(UA.androidTablet)).toBe("tablet");
    expect(detectDevice(UA.mac, 5)).toBe("tablet");
    expect(detectDevice(UA.mac, 0)).toBe("desktop");
    expect(detectDevice(UA.windows)).toBe("desktop");
  });
});

describe("handoffMode", () => {
  it("sends in-app browsers to the fallback path, computers to the QR dialog, and phones and tablets straight to wa.me", () => {
    expect(handoffMode(UA.instagram)).toEqual({ mode: "in_app", device: "mobile", inApp: "instagram" });
    expect(handoffMode(UA.windows).mode).toBe("desktop");
    expect(handoffMode(UA.pixel).mode).toBe("mobile");
    expect(handoffMode(UA.androidTablet).mode).toBe("mobile");
  });
});

describe("utmFromSearch", () => {
  it("keeps only utm_ parameters, capped", () => {
    expect(utmFromSearch("?utm_source=ig&utm_campaign=hanukkah&ref=x&fbclid=y")).toEqual({ utm_source: "ig", utm_campaign: "hanukkah" });
    expect(utmFromSearch("?a=1")).toBeUndefined();
    expect(utmFromSearch(`?utm_content=${"x".repeat(300)}`)?.utm_content).toHaveLength(120);
  });
});

describe("buildBeacon", () => {
  it("produces something the server schema accepts, with no identity fields", () => {
    const beacon = buildBeacon({
      token: "TM-4K7Q-8C2XQ9HJ3MRT6WVPZB",
      source: "product",
      device: "mobile",
      items: [{ productId: "round-tray", productName: "מגש אפוקסי עגול", choices: { גוון: "כחול ים" }, qty: 1 }],
      utm: { utm_source: "ig" },
    });
    expect(InquiryBeacon.safeParse(beacon).success).toBe(true);
    expect(Object.keys(beacon).sort()).toEqual(["device", "items", "source", "token", "utm"]);
  });

  it("carries the note and target date of a custom or events request, and drops empty ones", () => {
    const items = [{ productName: "הזמנה אישית", choices: { סוג: "מגש" }, qty: 3 }];
    const custom = buildBeacon({ token: "TM-4K7Q-8C2XQ9HJ3MRT6WVPZB", source: "custom", device: "mobile", items, details: { note: "  לחתונה של אחותי  ", targetDate: "2027-03-01" } });
    expect(custom.note).toBe("לחתונה של אחותי");
    expect(custom.targetDate).toBe("2027-03-01");
    expect(InquiryBeacon.safeParse(custom).success).toBe(true);

    const empty = buildBeacon({ token: "TM-4K7Q-8C2XQ9HJ3MRT6WVPZB", source: "events", device: "mobile", items, details: { note: "   ", targetDate: "" } });
    expect(Object.keys(empty).sort()).toEqual(["device", "items", "source", "token"]);
    expect(InquiryBeacon.safeParse(empty).success).toBe(true);
  });
});
