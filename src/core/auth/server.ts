import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "firebase-admin/auth";
import { adminApp } from "@/core/firebase/admin";
import { allowlistsFromEnv, decideRole, isRole, roles, SESSION_COOKIE, type Role } from "./allowlist";

export type SessionUser = { uid: string; email: string; role: Role };

/**
 * The signed-in admin user, or null. Verifies the session cookie (signature, expiry, revocation) and then
 * checks the `role` claim and that the e-mail is still on an allowlist, so removing someone from
 * ADMIN_EMAILS locks them out at the next request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  try {
    const decoded = await getAuth(adminApp()).verifySessionCookie(value, true);
    if (!decoded.email || !isRole(decoded.role)) return null;
    if (!decideRole(decoded.email, allowlistsFromEnv())) return null;
    return { uid: decoded.uid, email: decoded.email, role: decoded.role };
  } catch {
    return null;
  }
});

/** For pages and layouts: returns the user, or redirects to /admin/login. */
export async function requireRole(allowed: readonly Role[] = roles): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || !allowed.includes(user.role)) redirect("/admin/login");
  return user;
}
