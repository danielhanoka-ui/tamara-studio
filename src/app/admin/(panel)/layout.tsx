import type { ReactNode } from "react";
import { requireRole } from "@/core/auth/server";
import { AdminShell } from "@/features/admin/shell/AdminShell";

/**
 * Everything in the (panel) group needs a signed-in owner or support user. The login page lives outside
 * this group on purpose, so it is not behind the check. From here on the admin is client-side: it reads and
 * writes Firestore directly (offline cache, security rules) inside the shell.
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await requireRole();
  return <AdminShell uid={user.uid}>{children}</AdminShell>;
}
