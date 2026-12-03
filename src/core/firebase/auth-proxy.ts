/**
 * Google sign-in by redirect on the site's own domain (Firebase "redirect best practices", option 3).
 *
 * With `authDomain` set to `<project>.firebaseapp.com` while the admin runs on tamara-design.biz, browsers that
 * partition third-party storage (Safari, Chrome on phones, the installed app) lose the redirect result and
 * sign-in silently fails. So `authDomain` is the site's own host (NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN in
 * apphosting.yaml), and the site forwards Firebase's sign-in helper paths to the project's firebaseapp.com
 * host. Pure and dependency-free so next.config.ts can import it.
 *
 * Inactive against the Auth emulator, and when `authDomain` is still a Firebase host (nothing to forward).
 */

export type AuthProxyEnv = {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST?: string;
};

/** The paths the Firebase sign-in helper serves from `authDomain`. */
export const AUTH_HELPER_PATHS = ["/__/auth/:path*", "/__/firebase/:path*"] as const;

/** The firebaseapp.com origin to forward to, or null when no forwarding is needed. */
export function authProxyTarget(env: AuthProxyEnv): string | null {
  if (env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST) return null;
  const project = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const domain = env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim().toLowerCase();
  if (!project || !/^[a-z0-9-]{4,30}$/.test(project) || !domain) return null;
  if (domain.endsWith(".firebaseapp.com") || domain.endsWith(".web.app")) return null;
  return `https://${project}.firebaseapp.com`;
}

export function authProxyRewrites(env: AuthProxyEnv): Array<{ source: string; destination: string }> {
  const target = authProxyTarget(env);
  if (!target) return [];
  return AUTH_HELPER_PATHS.map((source) => ({ source, destination: `${target}${source}` }));
}
