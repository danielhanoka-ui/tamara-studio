"use client";

import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { getClientAuth } from "@/core/firebase/client";
import { markRedirectPending, redirectOutcome, takeRedirectPending } from "./redirect";

export type SignInResult =
  | { ok: true }
  /** The browser is leaving for Google; the result arrives through `completeRedirectSignIn` on return. */
  | { ok: false; reason: "redirecting" }
  | { ok: false; reason: "not_authorised" | "cancelled" | "error" }
  /** Back from Google without a result: the browser lost it (storage partitioning, a blocked cookie). */
  | { ok: false; reason: "redirect_lost" };

export type SignInMode = "popup" | "redirect";

async function exchange(idToken: string): Promise<"ok" | "refresh" | "not_authorised" | "error"> {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (res.status === 200) return "ok";
  if (res.status === 202) return "refresh";
  if (res.status === 403) return "not_authorised";
  return "error";
}

async function finish(user: User): Promise<SignInResult> {
  let outcome = await exchange(await user.getIdToken());
  if (outcome === "refresh") outcome = await exchange(await user.getIdToken(true)); // now carries the role claim
  if (outcome === "ok") return { ok: true };
  await firebaseSignOut(getClientAuth());
  return { ok: false, reason: outcome === "not_authorised" ? "not_authorised" : "error" };
}

/**
 * Popups are unreliable in an app installed to the home screen and on phones (blocked, or opened in a
 * separate browser that never reports back), so there we go through a full-page redirect instead.
 * Desktop browsers keep the popup, which does not lose the page.
 */
export function preferredSignInMode(): SignInMode {
  if (typeof window === "undefined") return "popup";
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const uaMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
  const mobile = uaMobile ?? /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return standalone || mobile ? "redirect" : "popup";
}

function provider() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return p;
}

/** Google sign-in, then exchange of the ID token for the httpOnly session cookie. */
export async function signInWithGoogle(mode: SignInMode = preferredSignInMode()): Promise<SignInResult> {
  const auth = getClientAuth();
  if (mode === "redirect") {
    try {
      markRedirectPending(sessionStore());
      await signInWithRedirect(auth, provider());
      return { ok: false, reason: "redirecting" };
    } catch {
      return { ok: false, reason: "error" };
    }
  }
  try {
    const { user } = await signInWithPopup(auth, provider());
    return await finish(user);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return { ok: false, reason: "cancelled" };
    }
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      return signInWithGoogle("redirect");
    }
    return { ok: false, reason: "error" };
  }
}

let redirectCheck: Promise<SignInResult | null> | null = null;

/**
 * Call when the login page loads. Returns null when no redirect sign-in is pending, otherwise the outcome of
 * the sign-in that started before the browser left for Google, including `redirect_lost` when it came back
 * empty. Runs once per page load (React may run the page's effect twice in development, and the pending mark
 * can only be read once), so every caller gets the same outcome.
 */
export function completeRedirectSignIn(): Promise<SignInResult | null> {
  redirectCheck ??= checkRedirectSignIn();
  return redirectCheck;
}

async function checkRedirectSignIn(): Promise<SignInResult | null> {
  const pending = takeRedirectPending(sessionStore());
  try {
    const auth = getClientAuth();
    const result = await getRedirectResult(auth);
    await auth.authStateReady();
    const outcome = redirectOutcome({ pending, hasResult: Boolean(result), hasUser: Boolean(auth.currentUser) });
    if (outcome === "none") return null;
    if (outcome === "lost") return { ok: false, reason: "redirect_lost" };
    return await finish(result?.user ?? auth.currentUser!);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/user-cancelled" || code === "auth/redirect-cancelled-by-user") return { ok: false, reason: "cancelled" };
    return { ok: false, reason: "error" };
  }
}

function sessionStore(): Storage | undefined {
  try {
    return typeof sessionStorage === "undefined" ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

export async function signOutAdmin(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" });
  try {
    await firebaseSignOut(getClientAuth());
  } catch {
    // the cookie is already gone; a failure here only leaves a client-side token behind
  }
}
