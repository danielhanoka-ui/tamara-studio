import type { Settings } from "@/core/schemas";

export const ISRAEL_TIMEZONE = "Asia/Jerusalem";

/**
 * Conservative Shabbat window in Israel time when `shabbatMode` is enabled:
 * Friday 16:00 through Saturday 20:30 covers winter and summer candle-lighting/havdalah
 * year-round without requiring astronomical tables.
 */
const SHABBAT_FRIDAY_START_MINUTES = 16 * 60;
const SHABBAT_SATURDAY_END_MINUTES = 20 * 60 + 30;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export type IsraelClock = {
  /** 0 = Sunday .. 6 = Saturday, matching Settings.hours. */
  weekday: number;
  /** Minutes since local midnight in Asia/Jerusalem (0..1439). */
  minutes: number;
  /** Local calendar date YYYY-MM-DD in Asia/Jerusalem. */
  dateIso: string;
};

/**
 * Converts a UTC instant into local weekday, minutes-since-midnight, and YYYY-MM-DD
 * in `Asia/Jerusalem`.
 */
export function getIsraelClock(now: Date = new Date()): IsraelClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ISRAEL_TIMEZONE,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const byType = new Map(parts.map((p) => [p.type, p.value]));
  const weekdayStr = byType.get("weekday") ?? "Sun";
  const weekday = WEEKDAY_INDEX[weekdayStr] ?? 0;
  const rawHour = Number(byType.get("hour") ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(byType.get("minute") ?? "0");
  const year = byType.get("year") ?? "1970";
  const month = byType.get("month") ?? "01";
  const day = byType.get("day") ?? "01";

  return {
    weekday,
    minutes: hour * 60 + minute,
    dateIso: `${year}-${month}-${day}`,
  };
}

/** Returns YYYY-MM-DD in Asia/Jerusalem. */
export function israelDateString(now: Date = new Date()): string {
  return getIsraelClock(now).dateIso;
}

/** Parses `"HH:MM"` (00:00..23:59) into minutes since midnight, or null if malformed. */
export function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/** True when `minutes` falls inside `[from, to)`, supporting overnight windows (e.g. 21:00..08:00). */
export function isWithinTimeWindow(minutes: number, fromMinutes: number, toMinutes: number): boolean {
  if (fromMinutes === toMinutes) return false;
  if (fromMinutes < toMinutes) {
    return minutes >= fromMinutes && minutes < toMinutes;
  }
  return minutes >= fromMinutes || minutes < toMinutes;
}

export type QuietCheckResult =
  | { quiet: false; clock: IsraelClock }
  | { quiet: true; reason: "shabbat" | "quiet_hours"; clock: IsraelClock };

/**
 * Checks whether automated notifications/reminders should pause at `now` based on
 * `settings/main` quiet hours and Shabbat mode (docs/05 section 5.4).
 */
export function checkQuietTime(
  settings: Pick<Settings, "shabbatMode" | "notifications">,
  now: Date = new Date(),
): QuietCheckResult {
  const clock = getIsraelClock(now);

  if (settings.shabbatMode) {
    const isFridayEvening = clock.weekday === 5 && clock.minutes >= SHABBAT_FRIDAY_START_MINUTES;
    const isSaturdayBeforeHavdalah = clock.weekday === 6 && clock.minutes < SHABBAT_SATURDAY_END_MINUTES;
    if (isFridayEvening || isSaturdayBeforeHavdalah) {
      return { quiet: true, reason: "shabbat", clock };
    }
  }

  const from = parseTimeToMinutes(settings.notifications.quietFrom);
  const to = parseTimeToMinutes(settings.notifications.quietTo);
  if (from !== null && to !== null && isWithinTimeWindow(clock.minutes, from, to)) {
    return { quiet: true, reason: "quiet_hours", clock };
  }

  return { quiet: false, clock };
}

export function isQuietTime(
  settings: Pick<Settings, "shabbatMode" | "notifications">,
  now: Date = new Date(),
): boolean {
  return checkQuietTime(settings, now).quiet;
}
