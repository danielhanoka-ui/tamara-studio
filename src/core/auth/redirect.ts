/**
 * Remembers that a redirect sign-in was started, so that coming back without a result is reported instead of
 * silently showing the login button again. Pure apart from the storage it is given; unit-tested.
 */

export const REDIRECT_PENDING_KEY = "tm-admin-signin-redirect";
/** A redirect older than this is not waited for any more (the person may have closed the tab long ago). */
export const REDIRECT_PENDING_MAX_MS = 10 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function markRedirectPending(store: Store | undefined, now: number = Date.now()): void {
  try {
    store?.setItem(REDIRECT_PENDING_KEY, String(now));
  } catch {
    // storage blocked: a lost redirect then cannot be told apart from a first visit
  }
}

/** Reads and clears the mark. True when a redirect sign-in was started recently in this tab. */
export function takeRedirectPending(store: Store | undefined, now: number = Date.now()): boolean {
  try {
    const raw = store?.getItem(REDIRECT_PENDING_KEY);
    store?.removeItem(REDIRECT_PENDING_KEY);
    const at = Number(raw);
    return Boolean(raw) && Number.isFinite(at) && now - at >= 0 && now - at <= REDIRECT_PENDING_MAX_MS;
  } catch {
    return false;
  }
}

export type RedirectOutcome = "none" | "signed_in" | "lost";

/**
 * What to make of the page load after a redirect: a result, or a signed-in user Firebase restored without one,
 * means continue; nothing at all after we sent the person to Google means the result was lost.
 */
export function redirectOutcome(args: { pending: boolean; hasResult: boolean; hasUser: boolean }): RedirectOutcome {
  if (args.hasResult) return "signed_in";
  if (!args.pending) return "none";
  return args.hasUser ? "signed_in" : "lost";
}
