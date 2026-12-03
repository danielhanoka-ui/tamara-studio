import { describe, expect, it } from "vitest";
import { Order, type Inquiry } from "@/core/schemas";
import { defaultMessageTemplates } from "@/core/defaults";
import { addDays, fromLocalInput, studioDate, studioMonth, timeAgo, toLocalInput } from "./dates";
import { diffFields } from "./diff";
import { fillOrderMessage, missingPlaceholders, orderPageUrl, placeholders, suggestedTemplate, templateValues } from "./messages";
import { cleanSlugInput, isValidSlug, slugify, uniqueSlug } from "./slug";
import { applyInquiryStatus, canMoveInquiry, isOrderOpen, nextOrderStage, orderStageNeedsConfirm } from "./status";
import { awaitingApproval, awaitingReply, dueThisWeek, orderDueDate, slotsLeftThisMonth } from "./today";
import { newId, newOrderToken } from "./token";

const NOW = new Date("2026-11-29T10:00:00+02:00");

function order(over: Partial<Order> = {}): Order {
  return Order.parse({
    id: over.id ?? "o1",
    token: "x".repeat(32),
    customerId: "c1",
    items: [{ productName: "מגש אפוקסי עגול", choices: {}, qty: 1 }],
    agreedPrice: 250,
    stage: "in_production",
    payment: { status: "unpaid", amountPaid: 0 },
    fulfiller: "tamara",
    delivery: { mode: "pickup" },
    createdAt: "2026-11-10T09:00:00+02:00",
    updatedAt: "2026-11-10T09:00:00+02:00",
    ...over,
  });
}

function inquiry(over: Partial<Inquiry>): Inquiry {
  return {
    id: "TM-AAAA",
    code: "TM-AAAA",
    status: "new",
    source: "product",
    items: [{ productName: "מגש", choices: {}, qty: 1 }],
    createdAt: "2026-11-29T09:00:00+02:00",
    updatedAt: "2026-11-29T09:00:00+02:00",
    ...over,
  };
}

describe("inquiry status transitions", () => {
  it("follows docs/05 section 5.3", () => {
    expect(canMoveInquiry("opened_whatsapp", "in_talk")).toBe(true);
    expect(canMoveInquiry("new", "quoted")).toBe(true);
    expect(canMoveInquiry("quoted", "won")).toBe(true);
    expect(canMoveInquiry("lost", "in_talk")).toBe(true);
    expect(canMoveInquiry("won", "in_talk")).toBe(false);
    expect(canMoveInquiry("lost", "won")).toBe(false);
    expect(canMoveInquiry("in_talk", "new")).toBe(false);
  });

  it("records the first reply time once", () => {
    const first = applyInquiryStatus({ status: "new" }, "in_talk", "2026-11-29T10:00:00.000Z");
    expect(first).toEqual({ status: "in_talk", updatedAt: "2026-11-29T10:00:00.000Z", firstReplyAt: "2026-11-29T10:00:00.000Z" });
    const later = applyInquiryStatus({ status: "in_talk", firstReplyAt: "2026-11-29T10:00:00.000Z" }, "quoted", "2026-11-30T10:00:00.000Z");
    expect(later.firstReplyAt).toBeUndefined();
  });

  it("needs a reason to close, and keeps it", () => {
    expect(() => applyInquiryStatus({ status: "new" }, "lost", "2026-11-29T10:00:00.000Z")).toThrow();
    const lost = applyInquiryStatus({ status: "new" }, "lost", "2026-11-29T10:00:00.000Z", "price");
    expect(lost.lostReason).toBe("price");
    expect(lost.firstReplyAt).toBeUndefined();
  });

  it("refuses a move that is not allowed", () => {
    expect(() => applyInquiryStatus({ status: "won" }, "in_talk", "2026-11-29T10:00:00.000Z")).toThrow();
  });
});

describe("order stages", () => {
  it("offers the next stage until completion", () => {
    expect(nextOrderStage("awaiting_design_approval")).toBe("awaiting_payment");
    expect(nextOrderStage("delivered")).toBe("completed");
    expect(nextOrderStage("completed")).toBeNull();
    expect(nextOrderStage("cancelled")).toBeNull();
  });
  it("asks before going back, cancelling or reopening", () => {
    expect(orderStageNeedsConfirm("in_production", "ready")).toBe(false);
    expect(orderStageNeedsConfirm("ready", "in_production")).toBe(true);
    expect(orderStageNeedsConfirm("ready", "cancelled")).toBe(true);
    expect(orderStageNeedsConfirm("cancelled", "in_production")).toBe(true);
  });
  it("knows which orders are still open", () => {
    expect(isOrderOpen("ready")).toBe(true);
    expect(isOrderOpen("delivered")).toBe(false);
  });
});

describe("slugify", () => {
  it("makes readable Latin slugs from Hebrew names", () => {
    expect(slugify("מגש אפוקסי עגול")).toBe("mgsh-apoksi-agol");
    expect(slugify("פמוטים לשבת")).toBe("pmotim-lshbt");
    expect(slugify("ברכת הבית עם שם משפחה")).toBe("brkt-hbit-am-shm-mshpcha");
  });
  it("keeps Latin and digits, drops punctuation and niqqud", () => {
    expect(slugify("Tote Bag 2026!")).toBe("tote-bag-2026");
    expect(slugify("יצירת קיר ״ים״")).toBe("ytzirt-kir-ym");
    expect(slugify("שָׁלוֹם")).toBe("shlom");
  });
  it("always returns a valid slug", () => {
    for (const name of ["", "!!!", "מגש", "  a  b  ", "א".repeat(200)]) {
      const s = slugify(name);
      expect(isValidSlug(s)).toBe(true);
      expect(s.length).toBeLessThanOrEqual(60);
    }
  });
  it("tidies typed slugs and avoids taken ones", () => {
    expect(cleanSlugInput("My Tray  2")).toBe("my-tray-2");
    expect(cleanSlugInput("מגש-tray")).toBe("-tray");
    expect(uniqueSlug("tray", new Set())).toBe("tray");
    expect(uniqueSlug("tray", new Set(["tray", "tray-2"]))).toBe("tray-3");
  });
});

describe("today counts", () => {
  it("lists inquiries waiting for a reply, dropping week-old WhatsApp clicks", () => {
    const list = awaitingReply(
      [
        inquiry({ id: "a", status: "new" }),
        inquiry({ id: "b", status: "opened_whatsapp" }),
        inquiry({ id: "c", status: "opened_whatsapp", createdAt: "2026-11-15T09:00:00+02:00" }),
        inquiry({ id: "d", status: "in_talk" }),
      ],
      NOW,
    );
    expect(list.map((i) => i.id).sort()).toEqual(["a", "b"]);
  });

  it("lists orders waiting for design approval", () => {
    expect(awaitingApproval([order({ id: "a", stage: "awaiting_design_approval" }), order({ id: "b" })]).map((o) => o.id)).toEqual(["a"]);
  });

  it("finds orders due this week, overdue included, by due date or pickup time", () => {
    const list = dueThisWeek(
      [
        order({ id: "late", dueDate: "2026-11-27" }),
        order({ id: "soon", dueDate: "2026-12-05" }),
        order({ id: "later", dueDate: "2026-12-06" }),
        order({ id: "pickup", delivery: { mode: "pickup", at: "2026-12-01T16:00:00+02:00" } }),
        order({ id: "done", dueDate: "2026-11-30", stage: "delivered" }),
        order({ id: "undated" }),
      ],
      NOW,
    );
    expect(list.map((o) => o.id)).toEqual(["late", "pickup", "soon"]);
    expect(orderDueDate(order({ delivery: { mode: "pickup", at: "2026-12-01T23:30:00Z" } }))).toBe("2026-12-02");
  });

  it("counts custom-order places left this month", () => {
    const orders = [
      order({ id: "1" }),
      order({ id: "2", createdAt: "2026-11-01T00:30:00+02:00" }),
      order({ id: "cancelled", stage: "cancelled" }),
      order({ id: "printful", fulfiller: "printful" }),
      order({ id: "october", createdAt: "2026-10-31T21:30:00Z" }), // 31.10 23:30 in Israel
    ];
    expect(slotsLeftThisMonth(orders, 5, NOW)).toBe(3);
    expect(slotsLeftThisMonth(orders, 1, NOW)).toBe(0);
    expect(slotsLeftThisMonth(orders, null, NOW)).toBeNull();
  });
});

describe("prepared messages", () => {
  const confirmed = defaultMessageTemplates.find((t) => t.key === "order_confirmed")!;
  const shipped = defaultMessageTemplates.find((t) => t.key === "shipped")!;

  it("fills name, items and price", () => {
    const o = order({ items: [{ productName: "מגש", choices: {}, qty: 2 }, { productName: "תחתיות", choices: {}, qty: 1 }], agreedPrice: 1250 });
    const text = fillOrderMessage(confirmed, o, { name: "נועה כהן" }, "https://tamara-design.biz/");
    expect(text).toBe("היי נועה, איזה כיף. סיכמנו: מגש × 2, תחתיות, 1,250 ₪.");
    expect(missingPlaceholders(text)).toEqual([]);
  });

  it("never sends a link to the order page, which does not exist yet", () => {
    for (const t of defaultMessageTemplates) {
      expect(t.body, t.key).not.toContain("{קישור}");
      expect(t.body, t.key).not.toMatch(/לעקוב|\/o\//);
    }
    expect(placeholders).not.toContain("קישור");
    // A template stored earlier with the placeholder keeps it visible for review instead of a dead link.
    const old = fillOrderMessage({ body: "אפשר לעקוב כאן: {קישור}" }, order(), { name: "נועה" }, "https://x.test");
    expect(old).not.toContain("/o/");
    expect(missingPlaceholders(old)).toEqual(["קישור"]);
  });

  it("leaves unknown values visible for review", () => {
    const text = fillOrderMessage(shipped, order({ delivery: { mode: "shipping" } }), { name: "נועה" }, "https://x.test");
    expect(missingPlaceholders(text)).toEqual(["מעקב"]);
    const withTracking = fillOrderMessage(shipped, order({ delivery: { mode: "shipping", tracking: "RR123IL" } }), { name: "נועה" }, "https://x.test");
    expect(withTracking).toContain("RR123IL");
  });

  it("accepts both {פריט} and {פריטים}", () => {
    const v = templateValues(order(), null, "https://x.test");
    expect(v["פריט"]).toBe(v["פריטים"]);
    expect(v["שם"]).toBeUndefined();
    expect(orderPageUrl("abc", "https://x.test/")).toBe("https://x.test/o/abc");
  });

  it("suggests the template for the stage", () => {
    expect(suggestedTemplate({ stage: "awaiting_design_approval", delivery: { mode: "pickup" } })).toBe("design_approval");
    expect(suggestedTemplate({ stage: "ready", delivery: { mode: "pickup" } })).toBe("ready_for_pickup");
    expect(suggestedTemplate({ stage: "ready", delivery: { mode: "shipping" } })).toBe("shipped");
    expect(suggestedTemplate({ stage: "completed", delivery: { mode: "pickup" } })).toBe("review_request");
  });
});

describe("tokens and ids", () => {
  it("order tokens carry at least 128 random bits and fit the schema", () => {
    const t = newOrderToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{32}$/); // 32 × 6 bits = 192
    expect(t.length).toBeGreaterThanOrEqual(22);
    expect(new Set(Array.from({ length: 200 }, () => newOrderToken())).size).toBe(200);
  });
  it("ids look like Firestore ids", () => {
    expect(newId()).toMatch(/^[A-Za-z0-9]{20}$/);
  });
});

describe("diffFields", () => {
  it("reports changed leaves with dotted paths and ignores timestamps", () => {
    const a = order();
    const b = { ...a, updatedAt: "2026-12-01T00:00:00Z", agreedPrice: 300, payment: { ...a.payment, status: "paid" as const }, notes: "סוד" };
    expect(diffFields(a, b, ["notes"])).toEqual([
      { field: "agreedPrice", from: "250", to: "300" },
      { field: "notes" },
      { field: "payment.status", from: "unpaid", to: "paid" },
    ]);
  });
});

describe("dates", () => {
  it("uses the studio's calendar", () => {
    expect(studioDate("2026-11-30T23:30:00Z")).toBe("2026-12-01");
    expect(studioMonth("2026-10-31T22:30:00Z")).toBe("2026-11");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("round-trips datetime-local values in Israel time", () => {
    const iso = fromLocalInput("2026-12-01T16:30")!;
    expect(iso).toBe("2026-12-01T14:30:00.000Z");
    expect(toLocalInput(iso)).toBe("2026-12-01T16:30");
    expect(fromLocalInput("2026-07-01T16:30")).toBe("2026-07-01T13:30:00.000Z");
  });
  it("says how long ago", () => {
    expect(timeAgo("2026-11-29T09:58:00+02:00", NOW)).toBe("לפני 2 דקות");
    expect(timeAgo("2026-11-29T08:00:00+02:00", NOW)).toBe("לפני שעתיים");
    expect(timeAgo("2026-11-28T09:00:00+02:00", NOW)).toBe("אתמול");
  });
});
