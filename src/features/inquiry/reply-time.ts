/**
 * The reassurance line under the WhatsApp button (docs/01 sections 1.7.7 and 1.8). Pure: settings and a
 * moment in time in, wording out. All clock maths happens in Asia/Jerusalem whatever the server or
 * browser time zone is.
 */
import type { Settings } from "@/core/schemas";

export type ReplySettings = Pick<Settings, "replyTimeText" | "hours" | "shabbatMode" | "vacation">;

export type ReplyLine = { kind: "open" | "closed" | "shabbat" | "vacation"; text: string };

const TZ = "Asia/Jerusalem";
const PREFIX = "בלי התחייבות.";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
/**
 * Shabbat mode covers Friday from closing time (or this hour if Friday is closed) to roughly the end of
 * Shabbat. A fixed approximation: the line only sets expectations, it does not gate anything.
 */
const FRIDAY_FALLBACK_START = "14:00";
const SATURDAY_END = "20:00";

type JerusalemTime = { weekday: number; minutes: number; date: string };

export function jerusalemTime(now: Date): JerusalemTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    weekday: WEEKDAYS.indexOf(get("weekday")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    date: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return v >= 0 && v <= 24 * 60 ? v : null;
}

function dayPart(fromMinutes: number): string {
  if (fromMinutes < 12 * 60) return "בבוקר";
  if (fromMinutes < 17 * 60) return "בצהריים";
  return "בערב";
}

/** "2027-03-12" → "12.3", the way the vacation line in docs/01 section 1.8 writes dates. */
function shortDate(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${Number(d)}.${Number(m)}`;
}

function onVacation(v: ReplySettings["vacation"], today: string): boolean {
  if (!v.active) return false;
  return !v.until || today <= v.until;
}

function inShabbat(t: JerusalemTime, hours: ReplySettings["hours"]): boolean {
  if (t.weekday === 5) {
    const start = toMinutes(hours[5]?.to ?? FRIDAY_FALLBACK_START) ?? toMinutes(FRIDAY_FALLBACK_START)!;
    return t.minutes >= start;
  }
  if (t.weekday === 6) return t.minutes < toMinutes(SATURDAY_END)!;
  return false;
}

export function replyLine(settings: ReplySettings, now: Date): ReplyLine {
  const t = jerusalemTime(now);

  if (onVacation(settings.vacation, t.date)) {
    const { message, until } = settings.vacation;
    const text =
      message?.trim() ||
      (until ? `הסטודיו בהפסקה עד ${shortDate(until)}. אפשר לכתוב לי, ואחזור כשאשוב` : "הסטודיו בהפסקה. אפשר לכתוב לי, ואחזור כשאשוב");
    return { kind: "vacation", text };
  }

  if (settings.shabbatMode && inShabbat(t, settings.hours)) {
    return { kind: "shabbat", text: `${PREFIX} אחזור אליכם במוצאי שבת` };
  }

  const today = settings.hours[t.weekday];
  const from = today ? toMinutes(today.from) : null;
  const to = today ? toMinutes(today.to) : null;
  if (from !== null && to !== null && t.minutes >= from && t.minutes < to) {
    return { kind: "open", text: `${PREFIX} עונה אישית, ${settings.replyTimeText}` };
  }

  // Closed now: name the next opening.
  if (from !== null && t.minutes < from) {
    return { kind: "closed", text: `${PREFIX} אחזור אליכם היום ${dayPart(from)}` };
  }
  for (let ahead = 1; ahead <= 7; ahead++) {
    const weekday = (t.weekday + ahead) % 7;
    const day = settings.hours[weekday];
    const start = day ? toMinutes(day.from) : null;
    if (start === null) continue;
    const when = ahead === 1 ? "מחר" : `ביום ${DAY_NAMES[weekday]}`;
    return { kind: "closed", text: `${PREFIX} אחזור אליכם ${when} ${dayPart(start)}` };
  }
  return { kind: "closed", text: `${PREFIX} אחזור אליכם בהקדם` };
}

/** The line before the browser knows the time: what the server renders and hydration starts from. */
export function defaultReplyLine(settings: Pick<ReplySettings, "replyTimeText">): ReplyLine {
  return { kind: "open", text: `${PREFIX} עונה אישית, ${settings.replyTimeText}` };
}

export function pickReplySettings(settings: Settings): ReplySettings {
  return { replyTimeText: settings.replyTimeText, hours: settings.hours, shabbatMode: settings.shabbatMode, vacation: settings.vacation };
}
