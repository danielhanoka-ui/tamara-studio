import { describe, expect, it, vi } from "vitest";
import { shouldEnforceAppCheck, verifyAppCheck } from "./app-check";

describe("App Check verification", () => {
  it("does not enforce when APP_CHECK_ENFORCE is unset, demo, or emulator", () => {
    expect(shouldEnforceAppCheck({ NODE_ENV: "production" })).toBe(false);
    expect(shouldEnforceAppCheck({ NODE_ENV: "production", APP_CHECK_ENFORCE: "1", DEMO_DATA: "1" })).toBe(false);
    expect(shouldEnforceAppCheck({ NODE_ENV: "production", APP_CHECK_ENFORCE: "1", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" })).toBe(false);
    expect(shouldEnforceAppCheck({ NODE_ENV: "production", APP_CHECK_ENFORCE: "1" })).toBe(true);
  });

  it("returns enforced: false when not enforced", async () => {
    const res = await verifyAppCheck(undefined, { env: { NODE_ENV: "production" } });
    expect(res).toEqual({ ok: true, enforced: false });
  });

  it("rejects missing or short tokens when enforced", async () => {
    const verifier = { verifyToken: vi.fn() };
    const env = { NODE_ENV: "production" as const, APP_CHECK_ENFORCE: "1" };
    expect(await verifyAppCheck(undefined, { env, verifier })).toEqual({ ok: false });
    expect(await verifyAppCheck("short", { env, verifier })).toEqual({ ok: false });
    expect(verifier.verifyToken).not.toHaveBeenCalled();
  });

  it("accepts valid tokens and rejects invalid tokens when enforced", async () => {
    const env = { NODE_ENV: "production" as const, APP_CHECK_ENFORCE: "1" };
    const okVerifier = { verifyToken: vi.fn().mockResolvedValue({ appId: "1:155:web:abc" }) };
    const token = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.valid-app-check-token";
    expect(await verifyAppCheck(token, { env, verifier: okVerifier })).toEqual({ ok: true, enforced: true });
    expect(okVerifier.verifyToken).toHaveBeenCalledWith(token);

    const failVerifier = { verifyToken: vi.fn().mockRejectedValue(new Error("expired")) };
    expect(await verifyAppCheck(token, { env, verifier: failVerifier })).toEqual({ ok: false });
  });
});
