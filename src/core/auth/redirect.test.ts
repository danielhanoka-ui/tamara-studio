import { describe, expect, it } from "vitest";
import { markRedirectPending, REDIRECT_PENDING_MAX_MS, redirectOutcome, takeRedirectPending } from "@/core/auth/redirect";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe("redirect sign-in bookkeeping", () => {
  it("remembers a started redirect once, and forgets old ones", () => {
    const s = memory();
    markRedirectPending(s, 1000);
    expect(takeRedirectPending(s, 2000)).toBe(true);
    expect(takeRedirectPending(s, 2000)).toBe(false);
    markRedirectPending(s, 0);
    expect(takeRedirectPending(s, REDIRECT_PENDING_MAX_MS + 1)).toBe(false);
  });

  it("survives blocked storage", () => {
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } };
    expect(() => markRedirectPending(blocked)).not.toThrow();
    expect(takeRedirectPending(blocked)).toBe(false);
    expect(takeRedirectPending(undefined)).toBe(false);
  });

  it("reports a redirect that came back empty as lost, never as nothing", () => {
    expect(redirectOutcome({ pending: false, hasResult: false, hasUser: false })).toBe("none");
    expect(redirectOutcome({ pending: true, hasResult: false, hasUser: false })).toBe("lost");
    expect(redirectOutcome({ pending: true, hasResult: false, hasUser: true })).toBe("signed_in");
    expect(redirectOutcome({ pending: false, hasResult: true, hasUser: true })).toBe("signed_in");
  });
});
