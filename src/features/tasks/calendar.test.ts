import { describe, expect, it } from "vitest";
import { desiredCollectionState, runCalendar, type CalendarStore, type SeasonalCollectionDoc } from "./calendar";

// 2026-03-20 01:00 IST (2026-03-19 23:00 UTC)
const NOW = new Date("2026-03-19T23:00:00.000Z");

describe("desiredCollectionState", () => {
  it("activates inside inclusive YYYY-MM-DD window and deactivates outside", () => {
    const col: SeasonalCollectionDoc = {
      id: "pesach",
      active: false,
      activeFrom: "2026-03-15",
      activeTo: "2026-04-10",
    };
    expect(desiredCollectionState(col, "2026-03-14")).toBe(false);
    expect(desiredCollectionState(col, "2026-03-15")).toBe(true);
    expect(desiredCollectionState(col, "2026-03-20")).toBe(true);
    expect(desiredCollectionState(col, "2026-04-10")).toBe(true);
    expect(desiredCollectionState(col, "2026-04-11")).toBe(false);
  });

  it("returns null for manual collections with no machine-readable date bounds", () => {
    expect(desiredCollectionState({ id: "manual", active: true }, "2026-03-20")).toBeNull();
    expect(
      desiredCollectionState({ id: "hebrew-only", active: false, hebrewDateFrom: "א׳ ניסן" }, "2026-03-20"),
    ).toBeNull();
  });
});

describe("runCalendar", () => {
  it("activates, deactivates, and skips unchanged collections", async () => {
    const updates: Array<{ id: string; active: boolean }> = [];
    const docs: SeasonalCollectionDoc[] = [
      { id: "pesach", active: false, activeFrom: "2026-03-15", activeTo: "2026-04-10" }, // activate
      { id: "purim", active: true, dateFrom: "2026-02-01", dateTo: "2026-03-05" }, // deactivate
      { id: "already-on", active: true, activeFrom: "2026-03-01", activeTo: "2026-04-01" }, // unchanged
      { id: "manual", active: true }, // unchanged
    ];

    const store: CalendarStore = {
      async listCollections() {
        return docs;
      },
      async setCollectionActive(id, active) {
        updates.push({ id, active });
      },
    };

    const res = await runCalendar({ store, now: NOW });
    expect(res).toEqual({
      date: "2026-03-20",
      checked: 4,
      activated: 1,
      deactivated: 1,
      unchanged: 2,
    });
    expect(updates).toEqual([
      { id: "pesach", active: true },
      { id: "purim", active: false },
    ]);
  });
});
