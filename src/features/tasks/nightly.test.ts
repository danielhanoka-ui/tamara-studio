import { describe, expect, it } from "vitest";
import { DEV_TASK_SECRET, DEV_TASK_SECRET_HEADER } from "@/core/tasks/auth";
import * as healthRoute from "@/app/api/health/route";
import * as remindersRoute from "@/app/api/tasks/reminders/route";
import * as digestRoute from "@/app/api/tasks/digest/route";
import * as nightlyRoute from "@/app/api/tasks/nightly/route";
import { handleNightlyTask, runNightly } from "./nightly";
import type { RetentionStore } from "./retention";
import type { CalendarStore } from "./calendar";

const NOW = new Date("2026-03-20T01:00:00.000Z");

function emptyRetentionStore(): RetentionStore {
  return {
    async listStaleOpenedWhatsapp() {
      return [];
    },
    async listOldInquiries() {
      return [];
    },
    async listExpiredRateLimitIds() {
      return [];
    },
    async closeInquiriesBatch() {},
    async deleteInquiriesBatch() {},
    async deleteRateLimitsBatch() {},
  };
}

function emptyCalendarStore(): CalendarStore {
  return {
    async listCollections() {
      return [];
    },
    async setCollectionActive() {},
  };
}

describe("nightly orchestration", () => {
  it("runs retention and calendar together", async () => {
    const res = await runNightly({
      retentionStore: emptyRetentionStore(),
      calendarStore: emptyCalendarStore(),
      now: NOW,
    });

    expect(res).toEqual({
      ok: true,
      retention: {
        closedOpenedWhatsapp: 0,
        deletedOldInquiries: 0,
        deletedExpiredRateLimits: 0,
      },
      calendar: {
        date: "2026-03-20",
        checked: 0,
        activated: 0,
        deactivated: 0,
        unchanged: 0,
      },
    });
  });

  it("enforces task auth and returns cache-control: no-store", async () => {
    const devAuth = { config: { devMode: true } };

    const unauth = await handleNightlyTask(new Request("http://localhost/api/tasks/nightly", { method: "POST" }), {
      auth: devAuth,
      retentionStore: emptyRetentionStore(),
      calendarStore: emptyCalendarStore(),
      now: NOW,
    });
    expect(unauth.status).toBe(401);

    const ok = await handleNightlyTask(
      new Request("http://localhost/api/tasks/nightly", {
        method: "POST",
        headers: { [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET },
      }),
      {
        auth: devAuth,
        retentionStore: emptyRetentionStore(),
        calendarStore: emptyCalendarStore(),
        now: NOW,
      },
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    const body = await ok.json();
    expect(body.ok).toBe(true);
    expect(body.retention).toBeDefined();
    expect(body.calendar).toBeDefined();
  });
});

describe("route exports & /api/health", () => {
  it("GET /api/health returns 200 with ok, service, ISO ts, and no-store", async () => {
    const res = healthRoute.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.service).toBe("tamara");
    expect(Number.isNaN(Date.parse(body.ts))).toBe(false);
  });

  it("all health and task routes export nodejs runtime and force-dynamic", () => {
    for (const mod of [healthRoute, remindersRoute, digestRoute, nightlyRoute]) {
      expect(mod.runtime).toBe("nodejs");
      expect(mod.dynamic).toBe("force-dynamic");
    }
  });
});
