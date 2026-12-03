import { handleImageTask } from "@/features/media/handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cloud Tasks, after an upload. Details in src/features/media/handler.ts and README.md. */
export async function POST(request: Request) {
  return handleImageTask(request);
}
