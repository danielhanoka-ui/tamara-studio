import { handleMediaProxy } from "@/features/media/proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cached proxy for processed image variants in the private GCS media bucket.
 * Avoids requiring public `allUsers` IAM on the bucket when org policies restrict public access.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  return handleMediaProxy(path);
}
