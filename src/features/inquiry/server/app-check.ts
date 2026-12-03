/**
 * Firebase App Check verification for public write routes (docs/06 section 6.6).
 *
 * Enforced in production when `APP_CHECK_ENFORCE=1` (and not in demo mode or against emulators).
 * The browser obtains a reCAPTCHA Enterprise App Check token via `firebase/app-check` and sends it
 * in the JSON body as `appCheckToken` (because `navigator.sendBeacon` cannot attach custom headers).
 */
import "server-only";
import { isDemoData } from "@/core/demo";

export type AppCheckResult = { ok: true; enforced: false } | { ok: true; enforced: true } | { ok: false };

export interface AppCheckVerifier {
  verifyToken(token: string): Promise<unknown>;
}

export function shouldEnforceAppCheck(env: NodeJS.ProcessEnv = process.env): boolean {
  if (isDemoData(env)) return false;
  if (env.FIRESTORE_EMULATOR_HOST) return false;
  return env.APP_CHECK_ENFORCE === "1" || env.APP_CHECK_ENFORCE === "true";
}

async function defaultVerifier(): Promise<AppCheckVerifier> {
  const [{ getAppCheck }, { adminApp }] = await Promise.all([
    import("firebase-admin/app-check"),
    import("@/core/firebase/admin"),
  ]);
  const appCheck = getAppCheck(adminApp());
  return {
    verifyToken: (token: string) => appCheck.verifyToken(token),
  };
}

export async function verifyAppCheck(
  token: unknown,
  deps: { env?: NodeJS.ProcessEnv; verifier?: AppCheckVerifier } = {},
): Promise<AppCheckResult> {
  if (!shouldEnforceAppCheck(deps.env)) {
    return { ok: true, enforced: false };
  }
  if (typeof token !== "string" || token.trim().length < 20) {
    return { ok: false };
  }
  try {
    const verifier = deps.verifier ?? (await defaultVerifier());
    await verifier.verifyToken(token.trim());
    return { ok: true, enforced: true };
  } catch {
    return { ok: false };
  }
}
