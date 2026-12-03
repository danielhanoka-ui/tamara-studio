import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { allowlistsFromEnv } from "@/core/auth/allowlist";
import { getSettings } from "@/core/data";
import type { Settings } from "@/core/schemas";
import { site } from "@/core/site";
import { requireTaskCaller } from "@/core/tasks/auth";
import { DEFAULT_GMAIL_SENDER, sendGmail, type GmailMessageInput, type GmailSendResult } from "./gmail";
import { sendPushToStaff, type PushPayload, type PushResult } from "./push";

export const NotificationKind = z.enum(["new_inquiry", "reminder", "digest", "low_stock", "printful_error", "system"]);
export type NotificationKind = z.infer<typeof NotificationKind>;

export const NotifyAdminInput = z.object({
  kind: NotificationKind,
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(2000),
  /** Relative admin path, e.g. `/admin/inquiries` or `/admin/orders/abc`. */
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((v) => v.startsWith("/") && !v.startsWith("//"), "url must be a relative path"),
  inquiryCode: z.string().trim().min(1).max(40).optional(),
});
export type NotifyAdminInput = z.infer<typeof NotifyAdminInput>;

export type QuietCheckResult = { quiet: false } | { quiet: true; reason: "quiet_hours" | "shabbat" };

export type EmailDeliverySummary = {
  attempted: number;
  sent: number;
  failed: number;
  skipped?: "not_configured" | "no_recipients";
};

export type NotifyAdminResult = {
  ok: true;
  suppressed?: "quiet_hours" | "shabbat";
  push: PushResult | null;
  email: EmailDeliverySummary | null;
};

export type NotifyAdminDeps = {
  getSettings?: () => Promise<Settings>;
  sendPush?: (payload: PushPayload) => Promise<PushResult>;
  sendEmail?: (message: GmailMessageInput) => Promise<GmailSendResult>;
  getAdminEmails?: () => string[];
  now?: () => Date;
  siteUrl?: string;
};

const TZ = "Asia/Jerusalem";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FRIDAY_FALLBACK_START = "14:00";
const SATURDAY_END = "20:00";

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) return null;
  const total = h * 60 + min;
  return total >= 0 && total <= 24 * 60 ? total : null;
}

function jerusalemClock(now: Date): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    weekday: WEEKDAYS.indexOf(get("weekday")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/**
 * Checks whether notifications should be suppressed at `now` according to `Asia/Jerusalem`
 * quiet hours (`settings.notifications.quietFrom`..`quietTo`) and `settings.shabbatMode`.
 */
export function checkQuietWindow(
  settings: Pick<Settings, "notifications" | "shabbatMode" | "hours">,
  now: Date = new Date(),
): QuietCheckResult {
  const clock = jerusalemClock(now);

  if (settings.shabbatMode) {
    if (clock.weekday === 5) {
      const start = toMinutes(settings.hours[5]?.to ?? FRIDAY_FALLBACK_START) ?? toMinutes(FRIDAY_FALLBACK_START)!;
      if (clock.minutes >= start) return { quiet: true, reason: "shabbat" };
    }
    if (clock.weekday === 6 && clock.minutes < toMinutes(SATURDAY_END)!) {
      return { quiet: true, reason: "shabbat" };
    }
  }

  const from = toMinutes(settings.notifications.quietFrom);
  const to = toMinutes(settings.notifications.quietTo);
  if (from !== null && to !== null && from !== to) {
    const inQuiet = from > to ? clock.minutes >= from || clock.minutes < to : clock.minutes >= from && clock.minutes < to;
    if (inQuiet) return { quiet: true, reason: "quiet_hours" };
  }

  return { quiet: false };
}

function defaultAdminEmails(): string[] {
  const admins = allowlistsFromEnv().admin;
  if (admins.length > 0) return [...admins];
  return [process.env.GMAIL_SENDER || DEFAULT_GMAIL_SENDER];
}

function buildEmailText(input: NotifyAdminInput, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  const fullUrl = `${base}${input.url}`;
  const lines = [input.body];
  if (input.inquiryCode) {
    lines.push("", `קוד פנייה: ${input.inquiryCode}`);
  }
  lines.push("", `לפתיחה באזור הניהול: ${fullUrl}`);
  return lines.join("\n");
}

/**
 * High-level admin notification dispatcher (docs/05 section 5.4).
 * - Respects quiet hours and Shabbat mode in Asia/Jerusalem.
 * - Sends Web Push via FCM to all active staff tokens when push is enabled.
 * - Sends Gmail for `digest`, or as a fallback when push is disabled or delivered to 0 devices.
 * - Never logs personal data or message content.
 */
export async function notifyAdmin(input: NotifyAdminInput, deps: NotifyAdminDeps = {}): Promise<NotifyAdminResult> {
  const settings = await (deps.getSettings ?? getSettings)();
  const now = (deps.now ?? (() => new Date()))();

  const quiet = checkQuietWindow(settings, now);
  if (quiet.quiet) {
    return {
      ok: true,
      suppressed: quiet.reason,
      push: null,
      email: null,
    };
  }

  let pushResult: PushResult | null = null;
  if (settings.notifications.push) {
    const pushSender = deps.sendPush ?? sendPushToStaff;
    pushResult = await pushSender({
      title: input.title,
      body: input.body,
      url: input.url,
      inquiryCode: input.inquiryCode,
      tag: input.inquiryCode ? `inquiry-${input.inquiryCode}` : input.kind,
    });
  }

  const shouldSendEmail =
    settings.notifications.email &&
    (input.kind === "digest" || !settings.notifications.push || (pushResult !== null && pushResult.sent === 0));

  let emailSummary: EmailDeliverySummary | null = null;
  if (shouldSendEmail) {
    const recipients = (deps.getAdminEmails ?? defaultAdminEmails)();
    if (recipients.length === 0) {
      emailSummary = { attempted: 0, sent: 0, failed: 0, skipped: "no_recipients" };
    } else {
      const emailSender = deps.sendEmail ?? sendGmail;
      const text = buildEmailText(input, deps.siteUrl ?? site.url);
      let sent = 0;
      let failed = 0;
      let allNotConfigured = true;

      for (const to of recipients) {
        const res = await emailSender({ to, subject: input.title, text });
        if (res.ok) {
          sent++;
          allNotConfigured = false;
        } else {
          failed++;
          if (res.reason !== "not_configured") {
            allNotConfigured = false;
          }
        }
      }

      emailSummary = allNotConfigured
        ? { attempted: recipients.length, sent: 0, failed: 0, skipped: "not_configured" }
        : { attempted: recipients.length, sent, failed };
    }
  }

  return {
    ok: true,
    push: pushResult,
    email: emailSummary,
  };
}

const noStore = { "cache-control": "no-store" };

export type NotifyTaskRouteDeps = {
  requireCaller?: (request: Request) => Promise<Response | null>;
  notify?: (input: NotifyAdminInput) => Promise<NotifyAdminResult>;
};

/**
 * Handler for `POST /api/tasks/notify`. Protected by `requireTaskCaller(request)` (OIDC / dev task secret).
 * Validates JSON body with `NotifyAdminInput` and dispatches via `notifyAdmin`.
 */
export async function handleNotifyTask(request: Request, deps: NotifyTaskRouteDeps = {}): Promise<Response> {
  const denied = await (deps.requireCaller ?? requireTaskCaller)(request);
  if (denied) return denied;

  const parsed = NotifyAdminInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }

  try {
    const result = await (deps.notify ?? notifyAdmin)(parsed.data);
    return NextResponse.json(result, { headers: noStore });
  } catch (e) {
    console.error("[tasks/notify] failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: noStore });
  }
}
