import "server-only";
import { JWT } from "google-auth-library";

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
export const GMAIL_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
export const DEFAULT_GMAIL_SENDER = "admin@tamara-design.biz";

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
};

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

async function fetchDwdAccessToken(env: Record<string, string | undefined>): Promise<string | null> {
  const creds = readGmailDwdCredentials(env);
  if (!creds) return null;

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
 * Sends a UTF-8 Hebrew email via Gmail API using Domain-Wide Delegation (`google-auth-library` JWT).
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
    accessToken = deps.getAccessToken ? await deps.getAccessToken() : await fetchDwdAccessToken(env);
  } catch (e) {
    console.error("[notifications/gmail] auth failed", e instanceof Error ? e.name : "unknown");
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
