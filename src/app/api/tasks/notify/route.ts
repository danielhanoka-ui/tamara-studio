import { handleNotifyTask } from "@/features/notifications/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cloud Tasks / Scheduler notification trigger. OIDC auth and Zod validation in src/features/notifications/notify.ts. */
export async function POST(request: Request) {
  return handleNotifyTask(request);
}
