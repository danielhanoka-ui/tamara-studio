import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { allowedOrigins, isAllowedOrigin, roles, type Role } from "@/core/auth/allowlist";
import { site } from "@/core/site";
import { CATALOG_TAG } from "./data";

/**
 * `POST /api/admin/revalidate`: the admin calls it right after any change that shows on the public site
 * (publishing, hiding, editing or deleting a product, adding, editing, reordering or deleting a category, a
 * colour's availability, public settings), so the change
 * appears at once instead of after the 60-second cache. Same checks as /api/admin/images: our own Origin
 * (CSRF), a verified session of an owner or support user.
 *
 * Clears the catalog data cache (no stale copy is served afterwards) and every public page below the site
 * layout, plus the given product pages, which are cached per slug.
 */
export const RevalidateBody = z.object({
  slugs: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120)).max(20).default([]),
});

export type RevalidateDeps = {
  getUser: () => Promise<{ role: Role } | null>;
  revalidateTag: (tag: string, profile: { expire: number }) => void;
  revalidatePath: (path: string, type?: "page" | "layout") => void;
  origins?: readonly string[];
};

const noStore = { "cache-control": "no-store" };

export async function handleRevalidate(request: Request, deps: RevalidateDeps): Promise<Response> {
  const origins = deps.origins ?? allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS);
  if (!isAllowedOrigin(request.headers.get("origin"), origins)) return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: noStore });

  const user = await deps.getUser();
  if (!user) return NextResponse.json({ error: "no_session" }, { status: 401, headers: noStore });
  if (!roles.includes(user.role)) return NextResponse.json({ error: "forbidden" }, { status: 403, headers: noStore });

  const parsed = RevalidateBody.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400, headers: noStore });

  // expire 0: the next request reads fresh data instead of being served the stale copy while it refreshes.
  deps.revalidateTag(CATALOG_TAG, { expire: 0 });
  deps.revalidatePath("/", "layout");
  deps.revalidatePath("/p/[slug]", "page");
  for (const slug of parsed.data.slugs) deps.revalidatePath(`/p/${slug}`);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
