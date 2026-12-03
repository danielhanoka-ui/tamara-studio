import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * Admin sign-in against the Auth emulator. The emulator's fake Google IdP lets the test mint a real
 * emulator-signed ID token for any e-mail, so no popup is involved. ADMIN_EMAILS / SUPPORT_EMAILS are set
 * in playwright.config.ts.
 */
const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099"}`;
const ORIGIN = "http://localhost:3000";
const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}/v1/projects/demo-tamara/databases/(default)/documents`;

async function googleIdToken(request: APIRequestContext, email: string): Promise<string> {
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

/** The same two-step exchange the login page performs: the first call may only set the role claim. */
async function createSession(request: APIRequestContext, email: string, origin = ORIGIN) {
  const post = async () =>
    request.post("/api/auth/session", {
      headers: { origin },
      data: { idToken: await googleIdToken(request, email) },
    });
  let res = await post();
  if (res.status() === 202) res = await post();
  return res;
}

test("unauthenticated /admin redirects to the login page", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("button", { name: "כניסה עם Google" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("an allowlisted e-mail gets in and can sign out", async ({ page }) => {
  const res = await createSession(page.request, "owner@example.test");
  expect(res.status()).toBe(200);
  expect((await res.json()).role).toBe("owner");
  const cookie = (await page.context().cookies()).find((c) => c.name === "__session");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByTestId("admin-email")).toHaveText("owner@example.test");

  // The session also recorded the account in staff/{uid}, which the security rules require with the claim.
  const staff = await page.request.get(`${FIRESTORE}/staff`, { headers: { authorization: "Bearer owner" } });
  const emails = ((await staff.json()).documents ?? []).map((d: { fields: { email: { stringValue: string } } }) => d.fields.email.stringValue);
  expect(emails).toContain("owner@example.test");

  // Things the admin keeps on the phone: an unsaved draft, and a page the service worker saved for offline use.
  await page.evaluate(async () => {
    localStorage.setItem("tm-admin-draft:convert:TM-TEST", JSON.stringify({ v: { name: "נועה" } }));
    localStorage.setItem("tm-other", "kept");
    await (await caches.open("tm-admin-v1")).put("/admin/customers", new Response("cached"));
  });

  await page.getByRole("button", { name: "יציאה" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  // Signing out removed them.
  const left = await page.evaluate(async () => ({ draft: localStorage.getItem("tm-admin-draft:convert:TM-TEST"), other: localStorage.getItem("tm-other"), caches: (await caches.keys()).filter((k) => k.startsWith("tm-admin-")) }));
  expect(left).toEqual({ draft: null, other: "kept", caches: [] });
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("coming back from Google without a result says so and offers a retry, never a silent no-op", async ({ page }) => {
  // As after a redirect sign-in whose result the browser lost: the page started it, nothing came back.
  await page.addInitScript(() => sessionStorage.setItem("tm-admin-signin-redirect", String(Date.now())));
  await page.goto("/admin/login");
  await expect(page.locator('p[role="alert"]')).toHaveText("חזרנו מ־Google בלי שהכניסה הושלמה. אפשר לנסות שוב, הפעם בחלון נפרד.");
  await expect(page.getByRole("button", { name: "לנסות שוב" })).toBeEnabled();
});

test("a support e-mail gets in", async ({ page }) => {
  const res = await createSession(page.request, "support@example.test");
  expect(res.status()).toBe(200);
  expect((await res.json()).role).toBe("support");
});

test("a non-allowlisted e-mail is refused and gets no session", async ({ page }) => {
  const res = await createSession(page.request, "stranger@example.test");
  expect(res.status()).toBe(403);
  expect(await res.json()).toEqual({ error: "not_authorised" });
  expect((await page.context().cookies()).some((c) => c.name === "__session")).toBe(false);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("the session route rejects a foreign or missing Origin", async ({ page }) => {
  const idToken = await googleIdToken(page.request, "owner@example.test");
  const foreign = await page.request.post("/api/auth/session", { headers: { origin: "https://evil.example" }, data: { idToken } });
  expect(foreign.status()).toBe(403);
  const missing = await page.request.post("/api/auth/session", { data: { idToken } });
  expect(missing.status()).toBe(403);
});
