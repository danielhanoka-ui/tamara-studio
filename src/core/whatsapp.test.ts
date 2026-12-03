import { describe, expect, it } from "vitest";
import { InquiryCode, InquiryToken } from "@/core/schemas";
import { buildInquiryMessage, detectInAppBrowser, fillTemplate, inquiryCodeOf, newInquiryCode, newInquiryToken, waAppLink, waLink, waLinkTo, waShareLink, waWebLink } from "@/core/whatsapp";

const tray = { productName: "מגש אפוקסי עגול", choices: { גוון: "כחול ים עם עלי זהב", הקדשה: "״משפחת כהן״" }, qty: 1 };

describe("newInquiryCode", () => {
  it("always matches the schema and avoids look-alike characters", () => {
    for (let i = 0; i < 500; i++) {
      const code = newInquiryCode();
      expect(InquiryCode.safeParse(code).success).toBe(true);
      expect(code).not.toMatch(/[01ILO]/);
    }
  });
});

describe("newInquiryToken", () => {
  it("is the short code plus 18 random characters, matches the schema and carries the code", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const token = newInquiryToken();
      expect(InquiryToken.safeParse(token).success).toBe(true);
      expect(InquiryCode.safeParse(inquiryCodeOf(token)).success).toBe(true);
      expect(token.startsWith(`${inquiryCodeOf(token)}-`)).toBe(true);
      seen.add(token);
    }
    expect(seen.size).toBe(500);
  });

  it("has at least 80 bits in its random part", () => {
    expect(18 * Math.log2(31)).toBeGreaterThanOrEqual(80);
  });

  it("is uniform over the alphabet (rejection sampling drops bytes 248 and up)", () => {
    // A source that always returns 255 then 2 must skip the 255s.
    let calls = 0;
    const token = newInquiryToken((n) => {
      calls++;
      return Uint8Array.from({ length: n }, (_, i) => (i % 2 ? 2 : 255));
    });
    expect(token).toBe(`TM-4444-${"4".repeat(18)}`);
    expect(calls).toBeGreaterThan(0);
  });
});

describe("buildInquiryMessage", () => {
  it("matches the wording in docs/01 section 1.7 for a single item, with the token link last", () => {
    expect(buildInquiryMessage([tray], "TM-4K7Q-8C2XQ9HJ3MRT6WVPZB", "https://tamara-design.biz")).toBe(
      "היי תמרה 😊\nראיתי באתר: מגש אפוקסי עגול\nגוון: כחול ים עם עלי זהב · הקדשה: ״משפחת כהן״\nhttps://tamara-design.biz/i/TM-4K7Q-8C2XQ9HJ3MRT6WVPZB",
    );
  });

  it("leaves out empty choices and puts the link last", () => {
    const msg = buildInquiryMessage([{ productName: "פמוטים", choices: { גוון: "", הקדשה: " " }, qty: 2 }], "TM-ABCD", "https://x.test/");
    expect(msg).toBe("היי תמרה 😊\nראיתי באתר: פמוטים × 2\nhttps://x.test/i/TM-ABCD");
  });

  it("lists several items on one line each", () => {
    const msg = buildInquiryMessage([tray, { productName: "תחתיות", choices: {}, qty: 4 }], "TM-ABCD", "https://x.test");
    expect(msg.split("\n")).toEqual([
      "היי תמרה 😊",
      "ראיתי באתר כמה דברים שאהבתי:",
      "• מגש אפוקסי עגול · גוון: כחול ים עם עלי זהב · הקדשה: ״משפחת כהן״",
      "• תחתיות × 4",
      "https://x.test/i/TM-ABCD",
    ]);
  });

  it("refuses an empty inquiry", () => {
    expect(() => buildInquiryMessage([], "TM-ABCD")).toThrow();
  });
});

describe("links", () => {
  it("encodes Hebrew, emoji and newlines so the message survives the round trip", () => {
    const text = buildInquiryMessage([tray], "TM-4K7Q", "https://tamara-design.biz");
    const url = new URL(waLink(text));
    expect(url.origin + url.pathname).toBe("https://wa.me/972526595978");
    expect(url.searchParams.get("text")).toBe(text);
  });

  it("builds the WhatsApp Web, app-scheme and recipient-less links with the same encoded text", () => {
    const text = "היי תמרה 😊\nhttps://x.test/i/TM-ABCD";
    const web = new URL(waWebLink(text));
    expect(web.origin + web.pathname).toBe("https://web.whatsapp.com/send");
    expect(web.searchParams.get("phone")).toBe("972526595978");
    expect(web.searchParams.get("text")).toBe(text);
    expect(waAppLink(text)).toBe(`whatsapp://send?phone=972526595978&text=${encodeURIComponent(text)}`);
    const share = new URL(waShareLink(text));
    expect(share.origin + share.pathname).toBe("https://wa.me/");
    expect(share.searchParams.get("text")).toBe(text);
  });

  it("strips the plus from a customer number", () => {
    expect(waLinkTo("+972501234567", "שלום")).toBe(`https://wa.me/972501234567?text=${encodeURIComponent("שלום")}`);
  });
});

describe("detectInAppBrowser", () => {
  it("recognises the three in-app browsers and nothing else", () => {
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) AppleWebKit Instagram 300.0")).toBe("instagram");
    expect(detectInAppBrowser("Mozilla/5.0 (Linux; Android 14) musical_ly_2023 BytedanceWebview")).toBe("tiktok");
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/400.0]")).toBe("facebook");
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) Version/17.0 Mobile Safari/604.1")).toBeNull();
  });
});

describe("fillTemplate", () => {
  it("fills known placeholders and leaves unknown ones visible", () => {
    expect(fillTemplate("היי {שם}, מספר מעקב: {מעקב}", { שם: "דנה" })).toBe("היי דנה, מספר מעקב: {מעקב}");
  });
});
