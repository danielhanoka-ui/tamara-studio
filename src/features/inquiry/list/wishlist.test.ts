import { describe, expect, it } from "vitest";
import { InquiryBeacon } from "@/core/schemas";
import { buildInquiryMessage } from "@/core/whatsapp";
import { addItem, hasItem, hintMessage, MAX_ITEMS, NOTE_MAX, parseStored, removeItem, serialize, toInquiryItems, updateNote } from "@/features/inquiry/list/wishlist";

const tray = { id: "round-tray", slug: "round-epoxy-tray", name: "מגש אפוקסי עגול", image: { path: "/graphics/sample/product-1.svg", alt: "מגש" } };
const vase = { id: "plaster-vase", slug: "plaster-bud-vase", name: "אגרטל גבס קטן" };
const now = new Date("2026-11-29T10:00:00Z");

describe("wishlist operations", () => {
  it("adds, updates choices without duplicating, notes and removes", () => {
    let list = addItem([], tray, { גוון: "כחול ים" }, now);
    list = addItem(list, vase, {}, now);
    list = updateNote(list, "round-tray", "למתנה לאמא");
    list = addItem(list, tray, { הקדשה: "משפחת כהן" }, now);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ choices: { גוון: "כחול ים", הקדשה: "משפחת כהן" }, note: "למתנה לאמא" });
    expect(hasItem(list, "plaster-vase")).toBe(true);
    list = removeItem(list, "plaster-vase");
    expect(hasItem(list, "plaster-vase")).toBe(false);
  });

  it("caps the list and the note", () => {
    let list: ReturnType<typeof addItem> = [];
    for (let i = 0; i < MAX_ITEMS + 5; i++) list = addItem(list, { id: `p${i}`, name: `פריט ${i}` }, {}, now);
    expect(list).toHaveLength(MAX_ITEMS);
    expect(updateNote(list, "p0", "א".repeat(500))[0]?.note).toHaveLength(NOTE_MAX);
  });

  it("refuses a product that does not fit the stored shape", () => {
    expect(addItem([], { id: "x", name: "" }, {}, now)).toEqual([]);
    expect(addItem([], { id: "x", slug: "Not A Slug", name: "x" }, {}, now)).toEqual([]);
  });
});

describe("storage round trip", () => {
  it("survives serialisation and tolerates junk", () => {
    const list = addItem([], tray, { גוון: "כחול ים" }, now);
    expect(parseStored(serialize(list))).toEqual(list);
    expect(parseStored(null)).toEqual([]);
    expect(parseStored("{not json")).toEqual([]);
    expect(parseStored(JSON.stringify({ v: 2, items: [] }))).toEqual([]);
    expect(parseStored(JSON.stringify({ v: 1, items: [{ nope: 1 }, list[0], list[0]] }))).toEqual(list);
  });
});

describe("toInquiryItems", () => {
  it("turns the list into one valid inquiry, with notes as a choice in the message", () => {
    let list = addItem([], tray, { גוון: "כחול ים" }, now);
    list = addItem(list, vase, {}, now);
    list = updateNote(list, "plaster-vase", " לחלון במטבח ");
    const items = toInquiryItems(list);
    expect(InquiryBeacon.safeParse({ token: "TM-ABCD-8C2XQ9HJ3MRT6WVPZB", source: "list", items }).success).toBe(true);
    expect(buildInquiryMessage(items, "TM-ABCD", "https://x.test").split("\n")).toEqual([
      "היי תמרה 😊",
      "ראיתי באתר כמה דברים שאהבתי:",
      "• מגש אפוקסי עגול · גוון: כחול ים",
      "• אגרטל גבס קטן · הערה: לחלון במטבח",
      "https://x.test/i/TM-ABCD",
    ]);
  });
});

describe("hintMessage", () => {
  it("lists names and product links, and leaves private notes out", () => {
    let list = addItem([], tray, {}, now);
    list = updateNote(addItem(list, vase, {}, now), "round-tray", "סוד");
    const msg = hintMessage(list, "https://x.test");
    expect(msg.split("\n")).toEqual([
      "רמז קטן, בלי לחץ 🙂",
      "שמרתי כמה דברים מהסטודיו של תמרה, למקרה שמחפשים לי מתנה:",
      "• מגש אפוקסי עגול",
      "https://x.test/p/round-epoxy-tray",
      "• אגרטל גבס קטן",
      "https://x.test/p/plaster-bud-vase",
    ]);
    expect(msg).not.toContain("סוד");
  });
});
