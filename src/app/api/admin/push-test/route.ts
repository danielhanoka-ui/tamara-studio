import { getSessionUser } from "@/core/auth/server";
import { handlePushTest } from "@/features/notifications/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sends a test notification to the signed-in staff member's own devices. Session cookie, role and Origin checked in the handler. */
export async function POST(request: Request) {
  return handlePushTest(request, { getUser: getSessionUser });
}
