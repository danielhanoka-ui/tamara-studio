import { handleNightlyTask } from "@/features/tasks/nightly";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cloud Scheduler (nightly): runs data retention and daily seasonal collection check. */
export async function POST(request: Request) {
  return handleNightlyTask(request);
}
