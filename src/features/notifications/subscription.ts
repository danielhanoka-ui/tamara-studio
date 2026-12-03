import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { allowedOrigins, isAllowedOrigin, roles, type Role } from "@/core/auth/allowlist";
import { site } from "@/core/site";
import { addStaffPushToken, removeStaffPushToken } from "./push";

export const PushSubscriptionBody = z.object({
  token: z.string().trim().min(10).max(4096),
});

export type PushSubscriptionDeps = {
  getUser: () => Promise<{ uid: string; role: Role } | null>;
  addToken?: (uid: string, token: string) => Promise<void>;
  removeToken?: (uid: string, token: string) => Promise<void>;
  origins?: readonly string[];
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
