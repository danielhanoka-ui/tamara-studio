import "server-only";
import { NextResponse } from "next/server";
import { requireTaskCaller, type OidcVerifier, type TaskAuthConfig } from "@/core/tasks/auth";
import { runCalendar, type CalendarResult, type CalendarStore } from "./calendar";
import { runRetention, type RetentionResult, type RetentionStore } from "./retention";

export type NightlyResult = {
  ok: true;
  retention: RetentionResult;
  calendar: CalendarResult;
};

/**
 * Nightly maintenance orchestrator (docs/06 section 6.4): runs data retention and
 * daily seasonal collection activation/deactivation in one Cloud Scheduler job.
 */
export async function runNightly(
  deps: {
    retentionStore?: RetentionStore;
    calendarStore?: CalendarStore;
    now?: Date;
    batchSize?: number;
  } = {},
): Promise<NightlyResult> {
  const now = deps.now ?? new Date();
  const retention = await runRetention({
    store: deps.retentionStore,
    now,
    batchSize: deps.batchSize,
  });
  const calendar = await runCalendar({
    store: deps.calendarStore,
    now,
  });

  return {
    ok: true,
    retention,
    calendar,
  };
}

export async function handleNightlyTask(
  request: Request,
  deps: {
    auth?: { verifier?: OidcVerifier; config?: TaskAuthConfig };
    retentionStore?: RetentionStore;
    calendarStore?: CalendarStore;
    now?: Date;
    batchSize?: number;
  } = {},
): Promise<Response> {
  const denied = await requireTaskCaller(request, deps.auth);
  if (denied) return denied;

  try {
    const result = await runNightly({
      retentionStore: deps.retentionStore,
      calendarStore: deps.calendarStore,
      now: deps.now,
      batchSize: deps.batchSize,
    });
    return NextResponse.json(result, { status: 200, headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[tasks/nightly] failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
