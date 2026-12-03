import { revalidatePath, revalidateTag } from "next/cache";
import { getSessionUser } from "@/core/auth/server";
import { handleRevalidate } from "@/features/catalog/revalidate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The admin, after a change the public catalog shows. Session cookie, role and Origin checked in the handler. */
export async function POST(request: Request) {
  return handleRevalidate(request, { getUser: getSessionUser, revalidateTag, revalidatePath });
}
