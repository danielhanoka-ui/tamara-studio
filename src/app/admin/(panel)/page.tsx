import { requireRole } from "@/core/auth/server";
import { TodayScreen } from "@/features/admin/screens/TodayScreen";
import { SignOutButton } from "../SignOutButton";

export default async function AdminToday() {
  const user = await requireRole();
  return (
    <>
      <TodayScreen />
      <footer className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-4 text-small text-fg-2">
        <span>
          מחוברת בתור <bdi data-testid="admin-email">{user.email}</bdi>
        </span>
        <SignOutButton />
      </footer>
    </>
  );
}
