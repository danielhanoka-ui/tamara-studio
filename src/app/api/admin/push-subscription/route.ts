import { getSessionUser } from "@/core/auth/server";
import { handlePushSubscribe, handlePushUnsubscribe } from "@/features/notifications/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Registers a Web Push / FCM device token on `staff/{uid}`. Session cookie, role and Origin checked in the handler. */
export async function POST(request: Request) {
  return handlePushSubscribe(request, { getUser: getSessionUser });
}

/** Removes a Web Push / FCM device token from `staff/{uid}`. Session cookie, role and Origin checked in the handler. */
export async function DELETE(request: Request) {
  return handlePushUnsubscribe(request, { getUser: getSessionUser });
}
