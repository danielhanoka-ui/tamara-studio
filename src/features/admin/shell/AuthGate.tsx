"use client";

/**
 * The server already checked the session cookie (requireRole in the panel layout). Firestore's security
 * rules, though, look at the browser's own Firebase user and its `role` claim. This gate makes sure that
 * user exists and matches the session before any data is read; if not, it asks /admin/session-token for a
 * one-off sign-in token for the same account.
 */
import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signInWithCustomToken, signOut } from "firebase/auth";
import { getClientAuth } from "@/core/firebase/client";
import { SignOutButton } from "@/app/admin/SignOutButton";

type State = "checking" | "ready" | "offline" | "failed";

async function bridge(): Promise<boolean> {
  const res = await fetch("/admin/session-token", { method: "POST" });
  if (!res.ok) return false;
  const { token } = (await res.json()) as { token?: string };
  if (!token) return false;
  await signInWithCustomToken(getClientAuth(), token);
  return true;
}

export function AuthGate({ uid, children }: { uid: string; children: ReactNode }) {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    const auth = getClientAuth();
    let busy = false;
    let live = true;
    const settle = (s: State) => live && setState(s);

    async function accept(user: NonNullable<typeof auth.currentUser>) {
      const claims = (await user.getIdTokenResult()).claims;
      if (claims.role !== "owner" && claims.role !== "support") await user.getIdToken(true);
      settle("ready");
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (busy) return; // our own bridge sign-in in progress; it finishes below
      try {
        if (user && user.uid === uid) return await accept(user);
        if (!navigator.onLine) return settle("offline");
        busy = true;
        if (user) await signOut(auth);
        const ok = await bridge();
        const now = auth.currentUser;
        busy = false;
        if (ok && now && now.uid === uid) await accept(now);
        else settle("failed");
      } catch {
        busy = false;
        settle(navigator.onLine ? "failed" : "offline");
      }
    });
    return () => {
      live = false;
      unsub();
    };
  }, [uid]);

  if (state === "ready") return <>{children}</>;
  if (state === "checking") {
    return (
      <p role="status" className="px-4 py-16 text-center text-fg-2">
        טוען…
      </p>
    );
  }
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <p className="font-display text-subtitle font-semibold">{state === "offline" ? "אין רשת כרגע, וצריך רשת לכניסה הראשונה במכשיר." : "החיבור לא הושלם."}</p>
      <SignOutButton label="להתחבר מחדש" />
    </div>
  );
}
