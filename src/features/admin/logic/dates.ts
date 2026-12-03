/** Calendar helpers in the studio's time zone. Pure; unit-tested. */

export const STUDIO_TZ = "Asia/Jerusalem";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** "2026-11-29" for the given instant, as the calendar reads in Hadera. */
export function studioDate(instant: Date | string): string {
  return dayFormat.format(typeof instant === "string" ? new Date(instant) : instant);
}

/** "2026-11" */
export function studioMonth(instant: Date | string): string {
  return studioDate(instant).slice(0, 7);
}

/** Adds whole days to a "YYYY-MM-DD" date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const shortDate = new Intl.DateTimeFormat("he-IL", { timeZone: STUDIO_TZ, day: "numeric", month: "numeric" });
const dateTime = new Intl.DateTimeFormat("he-IL", {
  timeZone: STUDIO_TZ,
  day: "numeric",
  month: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const weekday = new Intl.DateTimeFormat("he-IL", { timeZone: STUDIO_TZ, weekday: "long" });

/** "29.11" */
export function formatShortDate(value: string): string {
  const d = value.length === 10 ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return shortDate.format(d);
}

export function formatDateTime(value: string): string {
  return dateTime.format(new Date(value));
}

export function formatWeekday(value: string): string {
  const d = value.length === 10 ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return weekday.format(d);
}

/** "לפני 5 דקות", "לפני 3 שעות", "אתמול", "לפני 4 ימים", or a date. */
export function timeAgo(value: string, now: Date = new Date()): string {
  const ms = now.getTime() - new Date(value).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return "עכשיו";
  if (min < 60) return min === 1 ? "לפני דקה" : `לפני ${min} דקות`;
  const hours = Math.round(min / 60);
  if (hours < 24) return hours === 1 ? "לפני שעה" : hours === 2 ? "לפני שעתיים" : `לפני ${hours} שעות`;
  const days = Math.round(hours / 24);
  if (days === 1) return "אתמול";
  if (days < 7) return `לפני ${days} ימים`;
  return formatShortDate(value);
}

/** `<input type="datetime-local">` value ("2026-12-01T16:30") in studio time ↔ ISO instant. */
export function toLocalInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: STUDIO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function fromLocalInput(local: string): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return undefined;
  // Find the UTC instant whose studio-time rendering matches the typed wall-clock time.
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  for (const offsetHours of [2, 3, 1, 4, 0]) {
    const candidate = new Date(guess - offsetHours * 3_600_000).toISOString();
    if (toLocalInput(candidate) === local) return candidate;
  }
  return new Date(guess - 2 * 3_600_000).toISOString();
}
