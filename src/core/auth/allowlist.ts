/**
 * Pure parts of admin authentication: no I/O, no Firebase. Everything here is unit-tested.
 */

export const roles = ["owner", "support"] as const;
export type Role = (typeof roles)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (roles as readonly string[]).includes(value);
}

/** "A@x.com, b@x.com ,," -> ["a@x.com", "b@x.com"]. Lower-cased, trimmed, de-duplicated, must contain "@". */
export function parseEmailList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(/[,\s;]+/)) {
    const email = part.trim().toLowerCase();
    if (email.includes("@")) seen.add(email);
  }
  return [...seen];
}

export type Allowlists = { admin: readonly string[]; support: readonly string[] };

export function allowlistsFromEnv(env: Record<string, string | undefined> = process.env): Allowlists {
  return { admin: parseEmailList(env.ADMIN_EMAILS), support: parseEmailList(env.SUPPORT_EMAILS) };
}

/** Which role an e-mail gets. Owner wins if an address is on both lists. Null means not authorised. */
export function decideRole(email: string | null | undefined, lists: Allowlists): Role | null {
  if (!email) return null;
  const e = email.trim().toLowerCase();
  if (lists.admin.includes(e)) return "owner";
  if (lists.support.includes(e)) return "support";
  return null;
}

/** Origins that may call the session route: the site URL plus optional extras (e.g. the preview backend). */
export function allowedOrigins(siteUrl: string, extra: string | null | undefined): string[] {
  const out = new Set<string>();
  for (const candidate of [siteUrl, ...(extra ?? "").split(/[,\s]+/)]) {
    if (!candidate) continue;
    try {
      out.add(new URL(candidate).origin);
    } catch {
      // ignore malformed entries
    }
  }
  return [...out];
}

/** CSRF check: the request must carry an Origin header that is one of the allowed origins. */
export function isAllowedOrigin(origin: string | null | undefined, allowed: readonly string[]): boolean {
  return Boolean(origin) && allowed.includes(origin as string);
}

export const SESSION_COOKIE = "__session"; // the only cookie Firebase's CDN layer forwards to the backend
export const SESSION_MAX_AGE_SECONDS = 14 * 24 * 60 * 60;
