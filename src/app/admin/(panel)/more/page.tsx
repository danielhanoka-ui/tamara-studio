import type { Metadata } from "next";
import { requireRole } from "@/core/auth/server";
import { MoreScreen } from "@/features/admin/screens/MoreScreen";
import { SignOutButton } from "../../SignOutButton";

export const metadata: Metadata = { title: "עוד" };

export default async function Page() {
  const user = await requireRole();
  return <MoreScreen email={user.email} signOut={<SignOutButton />} />;
}
