import { redirect } from "next/navigation";
import { Title } from "@/components/ui/Typography";
import { getSessionUser } from "@/core/auth/server";
import { LoginButton } from "./LoginButton";

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/admin");
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-[var(--gutter)] py-10">
      <Title as="h1" working>
        כניסה לניהול
      </Title>
      <p className="mt-4 text-lead text-fg-2">הכניסה מיועדת למורשים בלבד, עם חשבון Google.</p>
      <LoginButton />
    </main>
  );
}
