import "server-only";
import { GoogleAuth, JWT } from "google-auth-library";

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
export const GMAIL_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
export const DEFAULT_GMAIL_SENDER = "admin@tamara-design.biz";
export const IAM_CREDENTIALS_ENDPOINT = "https://iamcredentials.googleapis.com/v1";
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const JWT_BEARER_GRANT = "urn:ietf:params:oauth:grant-type:jwt-bearer";
const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
/** The token endpoint accepts DWD assertions valid for at most one hour. */
const DWD_ASSERTION_LIFETIME_S = 3600;
/** Cached access tokens are replaced this long before they expire. */
const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;

export type GmailMessageInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type GmailSendResult =
  | { ok: true; messageId: string }
  | { ok: false; reason: "not_configured" | "invalid_recipient" | "auth_failed" | "api_error" | "network_error"; status?: number };

export type GmailDwdCredentials = {
  clientEmail: string;
  privateKey: string;
  subject: string;
};

export type GmailDeps = {
  /** Override access token acquisition (for tests or custom auth). Return null when DWD is not configured. */
  getAccessToken?: () => Promise<string | null>;
  fetch?: typeof globalThis.fetch;
  sender?: string;
  env?: Record<string, string | undefined>;
  /** Keyless path: ADC-authorised client for `signJwt` (default: `GoogleAuth` with the cloud-platform scope). */
  iam?: IamRequester;
  /** Clock in milliseconds (default `Date.now`), for the JWT claims and the token cache. */
  now?: () => number;
};

/** Keyless DWD: the runtime identity (ADC) signs the delegation JWT for this service account through IAM. */
export type GmailKeylessConfig = {
  serviceAccount: string;
  subject: string;
};

export type GmailAuthConfig =
  | { mode: "key"; credentials: GmailDwdCredentials }
  | { mode: "keyless"; keyless: GmailKeylessConfig };

/** The slice of `GoogleAuth` used for the ADC-authorised IAM Credentials call. */
export type IamRequester = {
  request<T>(opts: { url: string; method: "POST"; data: Record<string, unknown> }): Promise<{ data: T }>;
};

/**
 * Token acquisition failure with diagnostics that are safe to log: the stage, the HTTP status and, from the
 * token endpoint, its OAuth error code (e.g. `unauthorized_client` while the Workspace delegation is missing).
 */
export class GmailAuthError extends Error {
  readonly stage: "sign_jwt" | "token_exchange";
  readonly status?: number;
  readonly code?: string;

  constructor(stage: "sign_jwt" | "token_exchange", status?: number, code?: string) {
    super(`gmail dwd ${stage} failed`);
    this.name = "GmailAuthError";
    this.stage = stage;
    this.status = status;
    this.code = code;
  }
}

/** Strips CR/LF to prevent RFC 2822 header injection. */
function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

/** RFC 2047 UTF-8 Base64 encoded-word for non-ASCII headers (Hebrew subjects / display names). */
export function encodeMimeWord(value: string): string {
  const clean = sanitizeHeaderValue(value);
  return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

/** Splits base64 into 76-char lines per RFC 2045. */
function wrapBase64(b64: string): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    lines.push(b64.slice(i, i + 76));
  }
  return lines.join("\r\n");
}

function isValidEmailAddress(email: string): boolean {
  const clean = sanitizeHeaderValue(email);
  return clean.length >= 3 && clean.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

/**
 * Builds an RFC 2822 UTF-8 email (plain text, or multipart/alternative when HTML is provided)
 * encoded as base64url for Gmail API `users.messages.send`.
 */
export function buildRawGmailMessage(input: GmailMessageInput, sender: string): string {
  const fromEmail = sanitizeHeaderValue(sender);
  const toEmail = sanitizeHeaderValue(input.to);
  const fromHeader = `${encodeMimeWord("תמרה · הסטודיו שלי")} <${fromEmail}>`;
  const subjectHeader = encodeMimeWord(input.subject);

  const headers = [
    `From: ${fromHeader}`,
    `To: ${toEmail}`,
    `Subject: ${subjectHeader}`,
    "MIME-Version: 1.0",
  ];

  let rfc2822: string;
  if (input.html) {
    const boundary = "tamara_alt_boundary_v1";
    const textB64 = wrapBase64(Buffer.from(input.text, "utf8").toString("base64"));
    const htmlB64 = wrapBase64(Buffer.from(input.html, "utf8").toString("base64"));
    rfc2822 = [
      ...headers,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      textB64,
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      htmlB64,
      `--${boundary}--`,
      "",
    ].join("\r\n");
  } else {
    const textB64 = wrapBase64(Buffer.from(input.text, "utf8").toString("base64"));
    rfc2822 = [
      ...headers,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      textB64,
      "",
    ].join("\r\n");
  }

  return Buffer.from(rfc2822, "utf8").toString("base64url");
}

/**
 * Reads Domain-Wide Delegation service account credentials from the environment.
 * Supports either `GMAIL_DWD_CREDENTIALS_JSON` or (`GMAIL_SERVICE_ACCOUNT_EMAIL` + `GMAIL_SERVICE_ACCOUNT_PRIVATE_KEY`).
 * Returns null if DWD credentials are not configured.
 */
export function readGmailDwdCredentials(env: Record<string, string | undefined> = process.env): GmailDwdCredentials | null {
  const subject = sanitizeHeaderValue(env.GMAIL_SENDER || DEFAULT_GMAIL_SENDER);

  const jsonRaw = env.GMAIL_DWD_CREDENTIALS_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as { client_email?: unknown; private_key?: unknown };
      if (typeof parsed.client_email === "string" && typeof parsed.private_key === "string" && parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
          subject,
        };
      }
    } catch {
      // Malformed JSON treated as not configured; never log secret content.
      return null;
    }
  }

  const clientEmail = env.GMAIL_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKeyRaw = env.GMAIL_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (clientEmail && privateKeyRaw) {
    return {
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, "\n"),
      subject,
    };
  }

  return null;
}

/**
 * Reads the keyless DWD configuration: `GMAIL_DWD_SERVICE_ACCOUNT` names the delegated service account (on App
 * Hosting the runtime account itself). Anything that is not an e-mail address (empty, `off`) disables it.
 */
export function readGmailKeylessConfig(env: Record<string, string | undefined> = process.env): GmailKeylessConfig | null {
  const serviceAccount = env.GMAIL_DWD_SERVICE_ACCOUNT?.trim();
  if (!serviceAccount || !isValidEmailAddress(serviceAccount)) return null;
  return {
    serviceAccount,
    subject: sanitizeHeaderValue(env.GMAIL_SENDER || DEFAULT_GMAIL_SENDER),
  };
}

/**
 * Picks the DWD credential source. Precedence: key JSON > key e-mail + private key > keyless (IAM signJwt).
 * Returns null when none is configured.
 */
export function resolveGmailAuthConfig(env: Record<string, string | undefined> = process.env): GmailAuthConfig | null {
  const credentials = readGmailDwdCredentials(env);
  if (credentials) return { mode: "key", credentials };
  const keyless = readGmailKeylessConfig(env);
  if (keyless) return { mode: "keyless", keyless };
  return null;
}

type CachedToken = { token: string; expiresAt: number };
const tokenCache = new Map<string, CachedToken>();
const pendingTokens = new Map<string, Promise<CachedToken>>();
let defaultIam: IamRequester | null = null;

/** Drops cached keyless access tokens (tests; also after Gmail rejects a token). */
export function resetGmailTokenCache(): void {
  tokenCache.clear();
  pendingTokens.clear();
}

function getDefaultIam(): IamRequester {
  defaultIam ??= new GoogleAuth({ scopes: [CLOUD_PLATFORM_SCOPE] });
  return defaultIam;
}

function httpStatusOf(e: unknown): number | undefined {
  if (typeof e !== "object" || e === null) return undefined;
  const err = e as { status?: unknown; response?: { status?: unknown } };
  const status = typeof err.status === "number" ? err.status : err.response?.status;
  return typeof status === "number" ? status : undefined;
}

/** Signs the DWD assertion as the service account (IAM Credentials `signJwt`) and exchanges it for a token. */
async function mintKeylessToken(config: GmailKeylessConfig, deps: GmailDeps): Promise<CachedToken> {
  const nowMs = (deps.now ?? Date.now)();
  const iat = Math.floor(nowMs / 1000);
  const claims = {
    iss: config.serviceAccount,
    sub: config.subject,
    scope: GMAIL_SEND_SCOPE,
    aud: GOOGLE_TOKEN_ENDPOINT,
    iat,
    exp: iat + DWD_ASSERTION_LIFETIME_S,
  };

  let signedJwt: unknown;
  try {
    const res = await (deps.iam ?? getDefaultIam()).request<{ signedJwt?: unknown }>({
      url: `${IAM_CREDENTIALS_ENDPOINT}/projects/-/serviceAccounts/${encodeURIComponent(config.serviceAccount)}:signJwt`,
      method: "POST",
      data: { payload: JSON.stringify(claims) },
    });
    signedJwt = res.data?.signedJwt;
  } catch (e) {
    throw new GmailAuthError("sign_jwt", httpStatusOf(e));
  }
  if (typeof signedJwt !== "string" || !signedJwt) {
    throw new GmailAuthError("sign_jwt");
  }

  let res: Response;
  try {
    res = await (deps.fetch ?? globalThis.fetch)(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: JWT_BEARER_GRANT, assertion: signedJwt }).toString(),
    });
  } catch {
    throw new GmailAuthError("token_exchange");
  }

  const body = (await res.json().catch(() => null)) as
    | { access_token?: unknown; expires_in?: unknown; error?: unknown }
    | null;
  if (!res.ok || typeof body?.access_token !== "string" || !body.access_token) {
    // OAuth error codes are fixed identifiers; anything else is dropped rather than logged.
    const code = typeof body?.error === "string" && /^[a-z_]{1,40}$/.test(body.error) ? body.error : undefined;
    throw new GmailAuthError("token_exchange", res.status, code);
  }

  const expiresIn =
    typeof body.expires_in === "number" && body.expires_in > 0 ? body.expires_in : DWD_ASSERTION_LIFETIME_S;
  return { token: body.access_token, expiresAt: nowMs + expiresIn * 1000 };
}

/** Keyless access token, cached until shortly before expiry; concurrent callers share one request. */
async function fetchKeylessAccessToken(config: GmailKeylessConfig, deps: GmailDeps): Promise<string> {
  const key = `${config.serviceAccount}|${config.subject}`;
  const cached = tokenCache.get(key);
  if (cached && (deps.now ?? Date.now)() < cached.expiresAt - TOKEN_REFRESH_MARGIN_MS) {
    return cached.token;
  }

  let pending = pendingTokens.get(key);
  if (!pending) {
    pending = mintKeylessToken(config, deps)
      .then((fresh) => {
        tokenCache.set(key, fresh);
        return fresh;
      })
      .finally(() => pendingTokens.delete(key));
    pendingTokens.set(key, pending);
  }
  return (await pending).token;
}

async function fetchDwdAccessToken(env: Record<string, string | undefined>, deps: GmailDeps): Promise<string | null> {
  const config = resolveGmailAuthConfig(env);
  if (!config) return null;
  if (config.mode === "keyless") return fetchKeylessAccessToken(config.keyless, deps);

  const creds = config.credentials;
  const client = new JWT({
    email: creds.clientEmail,
    key: creds.privateKey,
    scopes: [GMAIL_SEND_SCOPE],
    subject: creds.subject,
  });

  const { token } = await client.getAccessToken();
  return token ?? null;
}

/**
 * Sends a UTF-8 Hebrew email via Gmail API using Domain-Wide Delegation: a service-account key
 * (`google-auth-library` JWT) or, keyless, a JWT signed through the IAM Credentials API (`resolveGmailAuthConfig`).
 * Returns a structured error (never throws) when DWD credentials are not configured or delivery fails.
 * Never logs recipient addresses, subjects, or message bodies.
 */
export async function sendGmail(input: GmailMessageInput, deps: GmailDeps = {}): Promise<GmailSendResult> {
  const env = deps.env ?? process.env;
  const sender = sanitizeHeaderValue(deps.sender ?? env.GMAIL_SENDER ?? DEFAULT_GMAIL_SENDER);

  if (!isValidEmailAddress(input.to)) {
    return { ok: false, reason: "invalid_recipient" };
  }

  let accessToken: string | null;
  try {
    accessToken = deps.getAccessToken ? await deps.getAccessToken() : await fetchDwdAccessToken(env, deps);
  } catch (e) {
    if (e instanceof GmailAuthError) {
      console.error("[notifications/gmail] auth failed", e.stage, e.status ?? "-", e.code ?? "-");
    } else {
      console.error("[notifications/gmail] auth failed", e instanceof Error ? e.name : "unknown");
    }
    return { ok: false, reason: "auth_failed" };
  }

  if (!accessToken) {
    return { ok: false, reason: "not_configured" };
  }

  const raw = buildRawGmailMessage(input, sender);
  const fetchImpl = deps.fetch ?? globalThis.fetch;

  try {
    const res = await fetchImpl(GMAIL_SEND_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ raw }),
    });

    if (!res.ok) {
      // A revoked or expired token: fetch a new one on the next send.
      if (res.status === 401) resetGmailTokenCache();
      console.error("[notifications/gmail] send rejected", res.status);
      return { ok: false, reason: "api_error", status: res.status };
    }

    const body = (await res.json().catch(() => null)) as { id?: unknown } | null;
    const messageId = typeof body?.id === "string" ? body.id : "";
    return { ok: true, messageId };
  } catch (e) {
    console.error("[notifications/gmail] network error", e instanceof Error ? e.name : "unknown");
    return { ok: false, reason: "network_error" };
  }
}
