import "server-only";
import { getAuth } from "firebase-admin/auth";
import { adminApp } from "@/core/firebase/admin";
import { allowlistsFromEnv, decideRole, isRole, SESSION_MAX_AGE_SECONDS, type Role } from "./allowlist";
import { recordStaffGrant, removeStaffAccess } from "./staff";

export type ExchangeResult =
  | { status: "ok"; cookie: string; role: Role }
  /** The role claim was just set on the account; the client must fetch a fresh ID token and try again. */
  | { status: "refresh" }
  | { status: "not_authorised" }
  | { status: "invalid" };

/**
 * Turns a Google-signed Firebase ID token into a session cookie, if (and only if) the verified e-mail is on
 * the ADMIN_EMAILS / SUPPORT_EMAILS allowlist. On first sign-in the role is stored as a custom claim; with
 * the session, the server records the user in `staff/{uid}` and removes everyone no longer allowed
 * (src/core/auth/staff.ts). Firestore and Storage rules check both. Anyone else gets no session.
 */
export async function exchangeIdToken(idToken: string): Promise<ExchangeResult> {
  const auth = getAuth(adminApp());
  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken);
  } catch {
    return { status: "invalid" };
  }
  if (!decoded.email || decoded.email_verified !== true) return { status: "not_authorised" };
  if (decoded.firebase.sign_in_provider !== "google.com") return { status: "not_authorised" };

  const role = decideRole(decoded.email, allowlistsFromEnv());
  if (!role) {
    // Removed from the allowlist: also drop a role granted earlier, the staff record and any open sessions.
    if (isRole(decoded.role)) await removeStaffAccess(decoded.uid);
    return { status: "not_authorised" };
  }

  if (decoded.role !== role) {
    await auth.setCustomUserClaims(decoded.uid, { ...(await claimsOf(decoded.uid)), role });
    return { status: "refresh" };
  }

  let cookie: string;
  try {
    cookie = await auth.createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 });
  } catch {
    // Typically a sign-in older than five minutes: ask the user to sign in again.
    return { status: "invalid" };
  }
  await recordStaffGrant(decoded.uid, decoded.email, role);
  return { status: "ok", cookie, role };
}

async function claimsOf(uid: string): Promise<Record<string, unknown>> {
  return (await getAuth(adminApp()).getUser(uid)).customClaims ?? {};
}
