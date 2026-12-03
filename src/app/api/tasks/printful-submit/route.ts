import { handlePrintfulSubmitTask } from "@/features/printful/submit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cloud Tasks handler for submitting a queued Printful draft order. OIDC-protected via requireTaskCaller. */
export async function POST(request: Request) {
  return handlePrintfulSubmitTask(request);
}
