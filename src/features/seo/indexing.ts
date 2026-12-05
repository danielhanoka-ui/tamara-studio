/**
 * Launch switch for search engines: SITE_INDEXING.
 *
 * - `on`: the site may be indexed. robots.txt, page metadata and headers are as they were before the switch.
 * - `off`, unset, or anything else: the whole site stays out of search results. robots.txt disallows everything,
 *   every page carries `noindex, nofollow`, and every response has `X-Robots-Tag: noindex, nofollow`.
 *
 * Off unless explicitly on, so a missing or mistyped value can never expose the sample catalogue or the draft
 * legal texts. Production sets it in apphosting.yaml (off until launch); the preview backend keeps it off for good.
 *
 * Read at build time as well as at runtime: next.config.ts headers() and the statically generated robots.txt are
 * fixed when the app is built, so App Hosting must provide the variable with availability BUILD and RUNTIME. A
 * change takes effect with the next rollout, never in a running instance.
 *
 * Pure and dependency-free (relative imports only) so next.config.ts can import it.
 */
import type { Metadata } from "next";
import { isDemoData } from "../../core/demo";

type Env = Record<string, string | undefined>;
type Robots = NonNullable<Metadata["robots"]>;

export const NOINDEX = { index: false, follow: false } as const;
export const NOINDEX_HEADER = "noindex, nofollow";

export function isIndexingEnabled(env: Env = process.env): boolean {
  return env.SITE_INDEXING?.trim().toLowerCase() === "on";
}

/**
 * Robots metadata for a page or layout. While the switch is off the result is always `noindex, nofollow`,
 * whatever the page asks for: Next.js replaces a parent's `robots` with the page's own, so the root layout alone
 * cannot hold the line. When on, the page's own value (or none) is used unchanged.
 */
export function pageRobots(robots?: Robots, env: Env = process.env): Robots | undefined {
  if (isIndexingEnabled(env)) return robots;
  return typeof robots === "object" && robots !== null ? { ...robots, ...NOINDEX } : { ...NOINDEX };
}

/** `X-Robots-Tag` entries for next.config.ts: sent while the switch is off, and always on a demo deployment. */
export function robotsHeaders(env: Env = process.env): { key: string; value: string }[] {
  return !isIndexingEnabled(env) || isDemoData(env) ? [{ key: "X-Robots-Tag", value: NOINDEX_HEADER }] : [];
}
