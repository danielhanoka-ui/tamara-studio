import "server-only";
import { getAuth } from "firebase-admin/auth";
import { adminApp } from "@/core/firebase/admin";
import { deleteStaffMember, listStaffMembers, upsertStaffMember, type StaffRecord } from "@/core/data";
import { allowlistsFromEnv, decideRole, type Allowlists, type Role } from "./allowlist";

/**
 * Keeps `staff/{uid}` in step with ADMIN_EMAILS / SUPPORT_EMAILS. The security rules need both the `role`
 * claim and that document, and a claim lives on in an ID token until it expires, so taking someone off the
 * list only takes full effect once their document is gone. That happens here, whenever any staff member is
 * granted a session or a sign-in token (infra/offboard.md): for every record whose e-mail is no longer
 * allowed, the document is deleted, the account's custom claims are cleared and its refresh tokens revoked
 * (which also invalidates its session cookies).
 */

export type StaffDeps = {
  list: () => Promise<StaffRecord[]>;
  remove: (uid: string) => Promise<void>;
  upsert: (uid: string, member: { email: string; role: Role }) => Promise<void>;
  clearClaims: (uid: string) => Promise<void>;
  revoke: (uid: string) => Promise<void>;
  lists: () => Allowlists;
};

const isMissingUser = (e: unknown) => (e as { code?: string }).code === "auth/user-not-found";

const defaultDeps = (): StaffDeps => ({
  list: listStaffMembers,
  remove: deleteStaffMember,
  upsert: (uid, member) => upsertStaffMember(uid, member),
  clearClaims: async (uid) => {
    try {
      await getAuth(adminApp()).setCustomUserClaims(uid, null);
    } catch (e) {
      if (!isMissingUser(e)) throw e;
    }
  },
  revoke: async (uid) => {
    try {
      await getAuth(adminApp()).revokeRefreshTokens(uid);
    } catch (e) {
      if (!isMissingUser(e)) throw e;
    }
  },
  lists: () => allowlistsFromEnv(),
});

/** Removes one person's staff access completely: document, claims, sessions. */
export async function removeStaffAccess(uid: string, deps: StaffDeps = defaultDeps()): Promise<void> {
  await deps.remove(uid);
  await deps.clearClaims(uid);
  await deps.revoke(uid);
}

/** Every staff record whose e-mail is no longer on a list is removed. Returns how many were removed. */
export async function reconcileStaff(deps: StaffDeps = defaultDeps()): Promise<number> {
  const lists = deps.lists();
  let removed = 0;
  for (const member of await deps.list()) {
    if (decideRole(member.email, lists)) continue;
    await removeStaffAccess(member.uid, deps);
    removed++;
  }
  return removed;
}

/**
 * Called when a session or sign-in token is granted to an allowlisted user: records them, then reconciles the
 * rest. A failed reconciliation is logged (error kind only) and does not block this user's sign-in; it runs
 * again at the next grant.
 */
export async function recordStaffGrant(uid: string, email: string, role: Role, deps: StaffDeps = defaultDeps()): Promise<void> {
  await deps.upsert(uid, { email, role });
  try {
    await reconcileStaff(deps);
  } catch (e) {
    console.error("[auth/staff] reconciliation failed", (e as { code?: unknown }).code ?? (e as Error).name);
  }
}
