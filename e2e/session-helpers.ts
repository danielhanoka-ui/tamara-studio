import { expect, type APIRequestContext, type Page } from "@playwright/test";

const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099"}`;
export const ORIGIN = "http://localhost:3000";

/** A Google sign-in through the Auth emulator; returns the Firebase ID token. */
export async function googleIdToken(request: APIRequestContext, email: string): Promise<string> {
  const res = await request.post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake`, {
    data: {
      postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub: `uid-${email}`, email, email_verified: true }))}&providerId=google.com`,
      requestUri: ORIGIN,
      returnIdpCredential: true,
      returnSecureToken: true,
    },
  });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).idToken;
}

/** As in e2e/auth.spec.ts: a session cookie for an allowlisted user (playwright.config.ts), minted through the emulator. */
export async function signInAs(page: Page, email = "owner@example.test") {
  const post = async () => page.request.post("/api/auth/session", { headers: { origin: ORIGIN }, data: { idToken: await googleIdToken(page.request, email) } });
  let res = await post();
  if (res.status() === 202) res = await post();
  expect(res.status()).toBe(200);
}
