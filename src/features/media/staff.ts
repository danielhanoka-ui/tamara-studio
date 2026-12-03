import "server-only";
import { NextResponse } from "next/server";
import { allowedOrigins, isAllowedOrigin, roles, type Role } from "@/core/auth/allowlist";
import { site } from "@/core/site";
import { ImageTaskBody, imageTaskResponse } from "./handler";
import { firebaseMediaStorage } from "./storage";
import type { MediaStorage } from "./task";

/** Staff may only have product photos processed; anything else under uploads/ stays with the task route. */
export const STAFF_UPLOAD_PREFIX = "uploads/products/";

export type StaffImageDeps = {
  /** The signed-in user from the session cookie (`getSessionUser`), or null. */
  getUser: () => Promise<{ role: Role } | null>;
  storage?: () => MediaStorage;
  /** Origins allowed to call; defaults to the site URL plus AUTH_EXTRA_ORIGINS, as for the session route. */
  origins?: readonly string[];
};

const noStore = { "cache-control": "no-store" };

/**
 * `POST /api/admin/images` with `{ "path": "uploads/products/<id>/<unique>.<ext>" }`: the admin calls this right
 * after an upload and stores the reply on the product image. Same processing and replies as `/api/tasks/image`,
 * but for a browser: our own Origin only (CSRF), and a verified session cookie of an owner or support user.
 */
export async function handleStaffImage(request: Request, deps: StaffImageDeps): Promise<Response> {
  const origins = deps.origins ?? allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS);
  if (!isAllowedOrigin(request.headers.get("origin"), origins)) return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: noStore });

  const user = await deps.getUser();
  if (!user) return NextResponse.json({ error: "no_session" }, { status: 401, headers: noStore });
  if (!roles.includes(user.role)) return NextResponse.json({ error: "forbidden" }, { status: 403, headers: noStore });

  const parsed = ImageTaskBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !parsed.data.path.startsWith(STAFF_UPLOAD_PREFIX)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }
  return imageTaskResponse(parsed.data.path, (deps.storage ?? firebaseMediaStorage)(), "admin/images");
}
