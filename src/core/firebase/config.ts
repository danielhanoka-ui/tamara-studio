/**
 * Firebase settings shared by the server (Admin SDK) and the admin's browser SDK. Pure and client-safe: the one
 * place both read the Firestore database id from, so the two can never point at different databases (the
 * preview backend uses its own database, docs/06 section 6.7).
 *
 * NEXT_PUBLIC_FIRESTORE_DATABASE_ID is inlined into the browser bundle at build time and read by the server at
 * run time, so it must be available at BUILD and RUNTIME (apphosting.yaml).
 */

export const DEFAULT_DATABASE_ID = "(default)";

/** Firestore's rule for named databases: lower-case letters, digits and hyphens, 4 to 63 characters. */
const NAMED_DATABASE = /^[a-z][a-z0-9-]{2,61}[a-z0-9]$/;

/** The Firestore database this deployment uses. An empty value means `(default)`; anything malformed throws. */
export function firestoreDatabaseId(value: string | undefined = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID): string {
  const id = value?.trim() ?? "";
  if (id === "" || id === DEFAULT_DATABASE_ID) return DEFAULT_DATABASE_ID;
  if (!NAMED_DATABASE.test(id)) throw new Error(`Invalid NEXT_PUBLIC_FIRESTORE_DATABASE_ID: ${JSON.stringify(id)}`);
  return id;
}
