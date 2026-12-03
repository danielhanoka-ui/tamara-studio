import { describe, expect, it } from "vitest";
import {
  runRetention,
  shouldAutoCloseInquiry,
  shouldDeleteOldInquiry,
  type RetentionInquiryDoc,
  type RetentionStore,
} from "./retention";

const NOW = new Date("2026-04-15T01:00:00.000Z");
const DAY_MS = 86_400_000;
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY_MS).toISOString();

describe("retention predicates", () => {
  const cutoff7dMs = NOW.getTime() - 7 * DAY_MS;
  const cutoff90dMs = NOW.getTime() - 90 * DAY_MS;

  it("auto-closes only untouched opened_whatsapp inquiries older than 7 days", () => {
    expect(shouldAutoCloseInquiry({ id: "1", status: "opened_whatsapp", createdAt: daysAgo(8) }, cutoff7dMs)).toBe(true);
    expect(shouldAutoCloseInquiry({ id: "2", status: "opened_whatsapp", createdAt: daysAgo(6) }, cutoff7dMs)).toBe(false);
    expect(
      shouldAutoCloseInquiry({ id: "3", status: "opened_whatsapp", createdAt: daysAgo(10), firstReplyAt: daysAgo(9) }, cutoff7dMs),
    ).toBe(false);
    expect(
      shouldAutoCloseInquiry({ id: "4", status: "opened_whatsapp", createdAt: daysAgo(10), customerId: "c1" }, cutoff7dMs),
    ).toBe(false);
    expect(shouldAutoCloseInquiry({ id: "5", status: "new", createdAt: daysAgo(10) }, cutoff7dMs)).toBe(false);
  });

  it("deletes only untouched anonymous inquiries (opened_whatsapp or lost) older than 90 days", () => {
    expect(shouldDeleteOldInquiry({ id: "1", status: "lost", createdAt: daysAgo(91) }, cutoff90dMs)).toBe(true);
    expect(shouldDeleteOldInquiry({ id: "2", status: "opened_whatsapp", createdAt: daysAgo(95) }, cutoff90dMs)).toBe(true);
    expect(shouldDeleteOldInquiry({ id: "3", status: "lost", createdAt: daysAgo(89) }, cutoff90dMs)).toBe(false);
    expect(shouldDeleteOldInquiry({ id: "4", status: "lost", createdAt: daysAgo(100), firstReplyAt: daysAgo(99) }, cutoff90dMs)).toBe(false);
    expect(shouldDeleteOldInquiry({ id: "5", status: "lost", createdAt: daysAgo(100), customerId: "c1" }, cutoff90dMs)).toBe(false);
    expect(shouldDeleteOldInquiry({ id: "6", status: "lost", createdAt: daysAgo(100), hasContact: true }, cutoff90dMs)).toBe(false);
    expect(shouldDeleteOldInquiry({ id: "7", status: "won", createdAt: daysAgo(120) }, cutoff90dMs)).toBe(false);
  });
});

describe("runRetention", () => {
  it("batches deletions and auto-closes stale inquiries without closing already-deleted ones", async () => {
    const closedBatches: string[][] = [];
    const deletedInquiryBatches: string[][] = [];
    const deletedRateLimitBatches: string[][] = [];

    const oldDocs: RetentionInquiryDoc[] = [
      { id: "old-1", status: "lost", createdAt: daysAgo(95) },
      { id: "old-2", status: "opened_whatsapp", createdAt: daysAgo(100) },
      { id: "old-3", status: "lost", createdAt: daysAgo(120) },
      { id: "old-keep-replied", status: "lost", createdAt: daysAgo(120), firstReplyAt: daysAgo(119) },
      { id: "old-keep-won", status: "won", createdAt: daysAgo(120) },
    ];

    const staleDocs: RetentionInquiryDoc[] = [
      { id: "old-2", status: "opened_whatsapp", createdAt: daysAgo(100) }, // already deleted above
      { id: "stale-1", status: "opened_whatsapp", createdAt: daysAgo(8) },
      { id: "stale-2", status: "opened_whatsapp", createdAt: daysAgo(12) },
      { id: "stale-3", status: "opened_whatsapp", createdAt: daysAgo(20) },
      { id: "stale-fresh", status: "opened_whatsapp", createdAt: daysAgo(3) },
    ];

    const store: RetentionStore = {
      async listOldInquiries() {
        return oldDocs;
      },
      async listStaleOpenedWhatsapp() {
        return staleDocs;
      },
      async listExpiredRateLimitIds() {
        return ["rl-1", "rl-2", "rl-3"];
      },
      async closeInquiriesBatch(ids) {
        closedBatches.push([...ids]);
      },
      async deleteInquiriesBatch(ids) {
        deletedInquiryBatches.push([...ids]);
      },
      async deleteRateLimitsBatch(ids) {
        deletedRateLimitBatches.push([...ids]);
      },
    };

    const res = await runRetention({ store, now: NOW, batchSize: 2 });

    expect(res).toEqual({
      closedOpenedWhatsapp: 3,
      deletedOldInquiries: 3,
      deletedExpiredRateLimits: 3,
    });
    expect(deletedInquiryBatches).toEqual([["old-1", "old-2"], ["old-3"]]);
    expect(closedBatches).toEqual([["stale-1", "stale-2"], ["stale-3"]]);
    expect(deletedRateLimitBatches).toEqual([["rl-1", "rl-2"], ["rl-3"]]);
  });
});
