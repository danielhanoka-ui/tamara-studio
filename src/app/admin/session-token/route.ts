/**
 * POST /admin/session-token: lets the admin's browser-side Firebase sign in as the user the session cookie
 * already belongs to. Needed when the cookie is valid but the browser has no Firebase user of its own: the
 * app installed to the home screen keeps storage apart from the browser it was installed from, site data was
 * cleared, or the sign-in happened on another tab that was closed before it finished. Without a browser-side
 * user, the security rules (which read the `role` claim) refuse every read.
 *
 * Same checks as the session route: our own Origin only, and a verified session of an allowlisted user. Like a
 * session grant, it records the user in `staff/{uid}` and reconciles the staff list (src/core/auth/staff.ts).
 * In production the server's service account needs permission to sign tokens
 * (roles/iam.serviceAccountTokenCreator on itself); against the emulator no signing is involved.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { adminApp } from "@/core/firebase/admin";
import { allowedOrigins, isAllowedOrigin } from "@/core/auth/allowlist";
import { getSessionUser } from "@/core/auth/server";
import { recordStaffGrant } from "@/core/auth/staff";
import { site } from "@/core/site";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req.headers.get("origin"), allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS))) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: noStore });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "no_session" }, { status: 401, headers: noStore });
  try {
    // The rules also need the staff record; keep it current and remove anyone no longer on the lists.
    await recordStaffGrant(user.uid, user.email, user.role);
    const token = await getAuth(adminApp()).createCustomToken(user.uid);
    return NextResponse.json({ token }, { status: 200, headers: noStore });
  } catch (e) {
    console.error("[admin/session-token] could not create a token", (e as { code?: unknown }).code ?? (e as Error).name);
    return NextResponse.json({ error: "server" }, { status: 500, headers: noStore });
  }
}
