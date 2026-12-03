/**
 * Authentication for `/api/tasks/*` (docs/06 section 6.4). Only Cloud Tasks and Cloud Scheduler may call these
 * routes: each request carries a Google-signed OIDC token for the dedicated tasks service account, and the route
 * checks its audience and the service account e-mail.
 *
 * The token check sits behind `OidcVerifier`, so the logic here is unit-tested with a fake. The real verifier
 * (`googleOidcVerifier`) calls Google's public keys and has not been exercised against Google in this repo.
 *
 * Against the emulators a fixed secret header is accepted instead, so tasks can be triggered by hand and in
 * tests. That path is closed whenever NODE_ENV is "production", whatever else the environment says.
 */
import { timingSafeEqual } from "node:crypto";

export const DEV_TASK_SECRET_HEADER = "x-dev-task-secret";
/** Not a secret: it only works against emulators and never in production. */
export const DEV_TASK_SECRET = "dev-task-secret";

export type OidcClaims = { email?: string; emailVerified?: boolean };

export interface OidcVerifier {
  /** Resolves with the claims of a valid token for `audience`; rejects (or resolves null) for anything else. */
  verify(token: string, audience: string): Promise<OidcClaims | null>;
}

export type TaskAuthConfig = {
  /** The `aud` the token must carry (the site's public origin). */
  audience?: string;
  /** The tasks service account, e.g. tamara-tasks@PROJECT.iam.gserviceaccount.com. */
  serviceAccountEmail?: string;
  /** True when running against the Firebase emulators and not in production. */
  devMode: boolean;
};

export type TaskAuthResult = { ok: true; via: "oidc" | "dev" } | { ok: false; status: 401 | 503 };

/** Reads the configuration from the environment. */
export function taskAuthConfigFromEnv(env: NodeJS.ProcessEnv = process.env): TaskAuthConfig {
  return {
    audience: env.TASKS_OIDC_AUDIENCE || undefined,
    serviceAccountEmail: env.TASKS_SERVICE_ACCOUNT_EMAIL || undefined,
    devMode: isDevTaskMode(env),
  };
}

/** The dev secret is honoured only against emulators, and never when NODE_ENV is "production". */
export function isDevTaskMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.FIRESTORE_EMULATOR_HOST) && env.NODE_ENV !== "production";
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(header);
  return m ? m[1]! : null;
}

export async function authorizeTaskRequest(request: Request, verifier: OidcVerifier, config: TaskAuthConfig): Promise<TaskAuthResult> {
  if (config.devMode) {
    const given = request.headers.get(DEV_TASK_SECRET_HEADER);
    if (given && safeEqual(given, DEV_TASK_SECRET)) return { ok: true, via: "dev" };
  }

  const token = bearer(request);
  if (!token) return { ok: false, status: 401 };
  // Misconfiguration must fail closed, and visibly different from a wrong token.
  if (!config.audience || !config.serviceAccountEmail) return { ok: false, status: 503 };

  try {
    const claims = await verifier.verify(token, config.audience);
    if (!claims || claims.emailVerified !== true || !claims.email) return { ok: false, status: 401 };
    if (!safeEqual(claims.email.toLowerCase(), config.serviceAccountEmail.toLowerCase())) return { ok: false, status: 401 };
    return { ok: true, via: "oidc" };
  } catch {
    return { ok: false, status: 401 };
  }
}

/**
 * Verifier backed by Google's public signing keys (google-auth-library checks signature, issuer, expiry and
 * audience). NOT exercised against Google in this repository: first real run is on the deployed service.
 */
export function googleOidcVerifier(): OidcVerifier {
  return {
    async verify(token, audience) {
      const { OAuth2Client } = await import("google-auth-library");
      const ticket = await new OAuth2Client().verifyIdToken({ idToken: token, audience });
      const payload = ticket.getPayload();
      if (!payload) return null;
      return { email: payload.email, emailVerified: payload.email_verified };
    },
  };
}

/**
 * For route handlers: returns a Response to send back when the caller is not allowed, or null to continue.
 * `verifier` and `config` are injectable for tests.
 */
export async function requireTaskCaller(
  request: Request,
  deps: { verifier?: OidcVerifier; config?: TaskAuthConfig } = {},
): Promise<Response | null> {
  const result = await authorizeTaskRequest(request, deps.verifier ?? googleOidcVerifier(), deps.config ?? taskAuthConfigFromEnv());
  if (result.ok) return null;
  return new Response(null, { status: result.status, headers: { "cache-control": "no-store" } });
}
