"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { CircledBangMark } from "@/components/ui/icons";
import { completeRedirectSignIn, signInWithGoogle, type SignInMode, type SignInResult } from "@/core/auth/client";

type Failure = Exclude<SignInResult, { ok: true }>["reason"];

const messages: Record<Exclude<Failure, "redirecting">, string> = {
  not_authorised: "החשבון הזה לא מורשה להיכנס לאזור הניהול.",
  cancelled: "הכניסה בוטלה.",
  error: "הכניסה לא הצליחה. כדאי לנסות שוב.",
  redirect_lost: "חזרנו מ־Google בלי שהכניסה הושלמה. אפשר לנסות שוב, הפעם בחלון נפרד.",
};

/**
 * Popup on desktop; full-page redirect in the installed app and on phones (see `signInWithGoogle`). After a
 * redirect the browser comes back here, and the pending result is completed on load.
 */
export function LoginButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // After a lost redirect, the retry uses a popup: the redirect has just failed in this browser.
  const [retryMode, setRetryMode] = useState<SignInMode | undefined>(undefined);

  function handle(result: SignInResult | null) {
    if (!result) return setBusy(false);
    if (result.ok) {
      router.replace("/admin");
      router.refresh();
      return;
    }
    if (result.reason === "redirecting") return; // the page is about to leave for Google
    if (result.reason === "redirect_lost") setRetryMode("popup");
    setError(messages[result.reason]);
    setBusy(false);
  }

  useEffect(() => {
    let live = true;
    completeRedirectSignIn().then((r) => live && handle(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onClick() {
    setBusy(true);
    setError(null);
    handle(await signInWithGoogle(retryMode));
  }

  return (
    <>
      <div className="mt-8">
        <Button fullWidth disabled={busy} onClick={onClick}>
          {error ? "לנסות שוב" : "כניסה עם Google"}
        </Button>
      </div>
      {/* The test (e2e/auth.spec.ts) reads this paragraph by its role: keep it a <p role="alert">. */}
      <p role="alert" className="mt-4 flex min-h-6 items-start gap-2 text-small font-semibold text-error">
        {error ? (
          <>
            <CircledBangMark className="mt-[0.15em] shrink-0" />
            {error}
          </>
        ) : null}
      </p>
    </>
  );
}
