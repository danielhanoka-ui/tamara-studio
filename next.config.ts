import type { NextConfig } from "next";
import { buildCsp } from "./src/features/consent/csp";
import { AUTH_HELPER_PATHS, authProxyRewrites } from "./src/core/firebase/auth-proxy";
import { robotsHeaders } from "./src/features/seo/indexing";

const csp = buildCsp({
  dev: process.env.NODE_ENV !== "production",
  gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || undefined,
  mediaBaseUrl: process.env.NEXT_PUBLIC_MEDIA_BASE_URL || undefined,
});

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // REPORT-ONLY for now: the browser reports violations in its console but blocks nothing.
  // To enforce, once production has been browsed with a clean console (home, shop, product, list, simulator,
  // admin sign-in popup, and GA after accepting measurement): change this key to "Content-Security-Policy".
  // Keep Report-Only on as well for one release if you add a `report-uri` / `report-to` endpoint first.
  // The policy itself is built in src/features/consent/csp.ts.
  { key: "Content-Security-Policy-Report-Only", value: csp },
  // X-Robots-Tag: noindex, nofollow on every response until SITE_INDEXING=on, and always on a demo deployment
  // (sample catalog, src/core/demo.ts). Fixed at build time, like every header here (src/features/seo/indexing.ts).
  ...robotsHeaders(),
];

// Firebase's sign-in helper, served on our own domain (src/core/firebase/auth-proxy.ts). Firebase Auth frames
// /__/auth/iframe from the page itself, so these paths may be framed by the same origin.
const authHelperHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy-Report-Only", value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
];

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["firebase-admin", "sharp"],
  async rewrites() {
    // Read at build time, like the NEXT_PUBLIC_* values themselves; empty against the Auth emulator.
    return authProxyRewrites({
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
    });
  },
  async headers() {
    // The catalog pages read their filters from the URL, so Next.js renders them per request and would
    // mark them uncacheable. Their content is public and comes from a 60-second cache, so the CDN may keep
    // them as long, and serve a stale copy for at most five more minutes while it refreshes (docs/06 section
    // 6.4). The admin also clears the server's copy whenever Tamara changes the catalog (/api/admin/revalidate).
    // Next.js keeps a Cache-Control header set here.
    const catalogCache = [{ key: "Cache-Control", value: "public, s-maxage=60, stale-while-revalidate=300" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      ...AUTH_HELPER_PATHS.map((source) => ({ source, headers: authHelperHeaders })),
      { source: "/shop", headers: catalogCache },
      { source: "/c/:slug", headers: catalogCache },
    ];
  },
};

export default config;
