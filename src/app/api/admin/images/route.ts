import { getSessionUser } from "@/core/auth/server";
import { handleStaffImage } from "@/features/media/staff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The admin, after each photo upload. Session cookie, role and Origin checked in src/features/media/staff.ts. */
export async function POST(request: Request) {
  return handleStaffImage(request, { getUser: getSessionUser });
}
