import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { allowedOrigins, isAllowedOrigin, roles, type Role } from "@/core/auth/allowlist";
import { site } from "@/core/site";
import { addStaffPushToken, removeStaffPushToken, sendPushToStaffMember, type PushPayload, type PushResult } from "./push";

export const PushSubscriptionBody = z.object({
  token: z.string().trim().min(10).max(4096),
});

export type PushSubscriptionDeps = {
  getUser: () => Promise<{ uid: string; role: Role } | null>;
  addToken?: (uid: string, token: string) => Promise<void>;
  removeToken?: (uid: string, token: string) => Promise<void>;
  sendTest?: (uid: string, payload: PushPayload) => Promise<PushResult>;
  origins?: readonly string[];
};

/** What the test notification says (Settings, "שליחת התראת בדיקה"). Opens the settings screen on tap. */
export const TEST_PUSH: PushPayload = {
  title: "תמרה · התראת בדיקה",
  body: "ההתראות מגיעות לטלפון הזה. פנייה חדשה תופיע כך.",
  url: "/admin/settings",
  tag: "push-test",
};

const noStore = { "cache-control": "no-store" };

async function authorizeAdmin(
  request: Request,
  deps: PushSubscriptionDeps,
): Promise<{ ok: true; uid: string } | { ok: false; response: Response }> {
  const origins = deps.origins ?? allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS);
  if (!isAllowedOrigin(request.headers.get("origin"), origins)) {
    return { ok: false, response: NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: noStore }) };
  }

  const user = await deps.getUser();
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: "no_session" }, { status: 401, headers: noStore }) };
  }
  if (!roles.includes(user.role)) {
    return { ok: false, response: NextResponse.json({ error: "forbidden" }, { status: 403, headers: noStore }) };
  }

  return { ok: true, uid: user.uid };
}

/**
 * `POST /api/admin/push-subscription`: registers an FCM/Web Push token on `staff/{uid}`.
 * Checks Origin (CSRF) and verified admin session cookie (same helper as `/api/admin/images` and `/api/admin/revalidate`).
 */
export async function handlePushSubscribe(request: Request, deps: PushSubscriptionDeps): Promise<Response> {
  const auth = await authorizeAdmin(request, deps);
  if (!auth.ok) return auth.response;

  const parsed = PushSubscriptionBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }

  try {
    await (deps.addToken ?? addStaffPushToken)(auth.uid, parsed.data.token);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    console.error("[admin/push-subscription] register failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: noStore });
  }
}

/**
 * `DELETE /api/admin/push-subscription`: removes an FCM/Web Push token from `staff/{uid}`.
 * Checks Origin (CSRF) and verified admin session cookie.
 */
export async function handlePushUnsubscribe(request: Request, deps: PushSubscriptionDeps): Promise<Response> {
  const auth = await authorizeAdmin(request, deps);
  if (!auth.ok) return auth.response;

  const parsed = PushSubscriptionBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }

  try {
    await (deps.removeToken ?? removeStaffPushToken)(auth.uid, parsed.data.token);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    console.error("[admin/push-subscription] remove failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: noStore });
  }
}

/**
 * `POST /api/admin/push-test`: sends a test notification to the signed-in staff member's own devices, so Tamara
 * can check on her phone that push works. Ignores quiet hours and the push switch in settings: it is an explicit
 * check. Same Origin and session checks as the subscription routes.
 *
 * 200 `{ ok, sent, failed }` when at least one device accepted it; 409 `no_devices` when none is registered;
 * 502 `not_delivered` when every device refused it (refused tokens are pruned); 503 `demo_mode`.
 */
export async function handlePushTest(request: Request, deps: PushSubscriptionDeps): Promise<Response> {
  const auth = await authorizeAdmin(request, deps);
  if (!auth.ok) return auth.response;

  try {
    const result = await (deps.sendTest ?? sendPushToStaffMember)(auth.uid, TEST_PUSH);
    if (result.skipped === "demo_mode") return NextResponse.json({ error: "demo_mode" }, { status: 503, headers: noStore });
    if (result.skipped === "no_tokens") return NextResponse.json({ error: "no_devices" }, { status: 409, headers: noStore });
    if (result.sent === 0) return NextResponse.json({ error: "not_delivered" }, { status: 502, headers: noStore });
    return NextResponse.json({ ok: true, sent: result.sent, failed: result.failed }, { headers: noStore });
  } catch (e) {
    console.error("[admin/push-test] failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: noStore });
  }
}
