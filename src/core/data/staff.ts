/**
 * `staff/{uid}`: the server's record of who currently holds an owner or support session. The security rules
 * require it next to the `role` claim (firestore.rules, storage.rules). Written in this deployment's database
 * and in `(default)`, which Storage rules read (src/core/firebase/admin.ts, staffDatabaseIds). Server only.
 */
import "server-only";
import { dbById, staffDatabaseIds } from "@/core/firebase/admin";
import { collections, StaffMember } from "@/core/schemas";

export type StaffRecord = StaffMember & { uid: string };

const staffCol = (databaseId: string) => dbById(databaseId).collection(collections.staff);

export async function upsertStaffMember(uid: string, member: Omit<StaffMember, "updatedAt">, now: Date = new Date()): Promise<void> {
  const doc = StaffMember.parse({ ...member, email: member.email.trim().toLowerCase(), updatedAt: now.toISOString() });
  await Promise.all(staffDatabaseIds().map((id) => staffCol(id).doc(uid).set(doc)));
}

/** Every staff record in any of the staff databases, one per uid. Malformed documents are kept with an empty e-mail, so they get removed. */
export async function listStaffMembers(): Promise<StaffRecord[]> {
  const byUid = new Map<string, StaffRecord>();
  for (const id of staffDatabaseIds()) {
    const snap = await staffCol(id).get();
    for (const d of snap.docs) {
      if (byUid.has(d.id)) continue;
      const r = StaffMember.safeParse(d.data());
      byUid.set(d.id, r.success ? { uid: d.id, ...r.data } : { uid: d.id, email: "", role: "support", updatedAt: new Date(0).toISOString() });
    }
  }
  return [...byUid.values()];
}

export async function deleteStaffMember(uid: string): Promise<void> {
  await Promise.all(staffDatabaseIds().map((id) => staffCol(id).doc(uid).delete()));
}
