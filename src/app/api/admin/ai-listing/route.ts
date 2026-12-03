import { getSessionUser } from "@/core/auth/server";
import { handleAdminAiListing } from "@/features/ai/listing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin product listing assistant powered by Vertex AI Gemini (europe-west4). */
export async function POST(request: Request) {
  return handleAdminAiListing(request, { getUser: getSessionUser });
}
