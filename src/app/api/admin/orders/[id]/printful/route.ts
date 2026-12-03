import { getSessionUser } from "@/core/auth/server";
import { handleAdminQueuePrintful } from "@/features/printful/submit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin trigger to queue a paid Printful order (none -> queued transaction). */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handleAdminQueuePrintful(request, id, { getUser: getSessionUser });
}
