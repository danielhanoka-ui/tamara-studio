import { describe, expect, it } from "vitest";
import { authProxyRewrites, authProxyTarget } from "@/core/firebase/auth-proxy";

describe("auth helper forwarding", () => {
  it("forwards /__/auth and /__/firebase to the project's firebaseapp.com when authDomain is the site", () => {
    expect(authProxyRewrites({ NEXT_PUBLIC_FIREBASE_PROJECT_ID: "tamara-studio", NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "tamara-design.biz" })).toEqual([
      { source: "/__/auth/:path*", destination: "https://tamara-studio.firebaseapp.com/__/auth/:path*" },
      { source: "/__/firebase/:path*", destination: "https://tamara-studio.firebaseapp.com/__/firebase/:path*" },
    ]);
  });

  it("is inactive against the emulator, with a Firebase authDomain, or without a valid project", () => {
    const site = { NEXT_PUBLIC_FIREBASE_PROJECT_ID: "tamara-studio", NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "tamara-design.biz" };
    expect(authProxyTarget({ ...site, NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" })).toBeNull();
    expect(authProxyTarget({ ...site, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "tamara-studio.firebaseapp.com" })).toBeNull();
    expect(authProxyTarget({ ...site, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "tamara-studio.web.app" })).toBeNull();
    expect(authProxyTarget({ ...site, NEXT_PUBLIC_FIREBASE_PROJECT_ID: "evil.com/x" })).toBeNull();
    expect(authProxyTarget({})).toBeNull();
  });
});
