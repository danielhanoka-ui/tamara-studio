import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildRawGmailMessage,
  DEFAULT_GMAIL_SENDER,
  encodeMimeWord,
  GMAIL_SEND_ENDPOINT,
  GMAIL_SEND_SCOPE,
  GOOGLE_TOKEN_ENDPOINT,
  readGmailDwdCredentials,
  readGmailKeylessConfig,
  resetGmailTokenCache,
  resolveGmailAuthConfig,
  sendGmail,
  type IamRequester,
} from "./gmail";

describe("notifications/gmail", () => {
  it("encodes RFC 2822 UTF-8 Hebrew messages cleanly with base64url", () => {
    const raw = buildRawGmailMessage(
      {
        to: "tamara@tamara-design.biz",
        subject: "פנייה חדשה · TM-4K7Q",
        text: "התקבלה פנייה חדשה באתר.\nקוד: TM-4K7Q",
      },
      DEFAULT_GMAIL_SENDER,
    );

    // Base64url must not contain +, / or =
    expect(raw).not.toMatch(/[+/=]/);

    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    expect(decoded).toContain(`To: tamara@tamara-design.biz`);
    expect(decoded).toContain(`From: ${encodeMimeWord("תמרה · הסטודיו שלי")} <${DEFAULT_GMAIL_SENDER}>`);
    expect(decoded).toContain(`Subject: ${encodeMimeWord("פנייה חדשה · TM-4K7Q")}`);
    expect(decoded).toContain('Content-Type: text/plain; charset="UTF-8"');
    expect(decoded).toContain("Content-Transfer-Encoding: base64");

    const bodyB64 = decoded.split("\r\n\r\n")[1]?.trim() ?? "";
    const bodyText = Buffer.from(bodyB64.replace(/\r\n/g, ""), "base64").toString("utf8");
    expect(bodyText).toBe("התקבלה פנייה חדשה באתר.\nקוד: TM-4K7Q");
  });

  it("supports multipart/alternative when HTML is provided and strips CRLF in headers", () => {
    const raw = buildRawGmailMessage(
      {
        to: "tamara@tamara-design.biz\r\nBcc: evil@example.com",
        subject: "בוקר טוב\r\nInjected: yes",
        text: "סיכום היום",
        html: '<div dir="rtl">סיכום היום</div>',
      },
      DEFAULT_GMAIL_SENDER,
    );

    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    expect(decoded).toContain('Content-Type: multipart/alternative; boundary="tamara_alt_boundary_v1"');
    expect(decoded).not.toContain("\r\nBcc:");
    expect(decoded).not.toContain("\r\nInjected:");
  });

  it("reads DWD credentials from JSON or split env vars and returns null when missing", () => {
    expect(readGmailDwdCredentials({})).toBeNull();
    expect(readGmailDwdCredentials({ GMAIL_DWD_CREDENTIALS_JSON: "not-json" })).toBeNull();

    const fromJson = readGmailDwdCredentials({
      GMAIL_DWD_CREDENTIALS_JSON: JSON.stringify({
        client_email: "tamara-app@proj.iam.gserviceaccount.com",
        private_key: "-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----",
      }),
      GMAIL_SENDER: "studio@tamara-design.biz",
    });
    expect(fromJson).toEqual({
      clientEmail: "tamara-app@proj.iam.gserviceaccount.com",
      privateKey: "-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----",
      subject: "studio@tamara-design.biz",
    });

    const fromSplit = readGmailDwdCredentials({
      GMAIL_SERVICE_ACCOUNT_EMAIL: "tamara-app@proj.iam.gserviceaccount.com",
      GMAIL_SERVICE_ACCOUNT_PRIVATE_KEY: "KEY\\nLINE2",
    });
    expect(fromSplit).toEqual({
      clientEmail: "tamara-app@proj.iam.gserviceaccount.com",
      privateKey: "KEY\nLINE2",
      subject: DEFAULT_GMAIL_SENDER,
    });
  });

  it("returns not_configured gracefully when DWD credentials are absent", async () => {
    const fetchMock = vi.fn();
    const res = await sendGmail(
      { to: "admin@tamara-design.biz", subject: "בדיקה", text: "תוכן" },
      { env: {}, fetch: fetchMock as unknown as typeof fetch },
    );
    expect(res).toEqual({ ok: false, reason: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid recipient addresses before auth or network", async () => {
    const getAccessToken = vi.fn();
    const res = await sendGmail(
      { to: "not-an-email", subject: "בדיקה", text: "תוכן" },
      { getAccessToken },
    );
    expect(res).toEqual({ ok: false, reason: "invalid_recipient" });
    expect(getAccessToken).not.toHaveBeenCalled();
  });

  it("sends message via Gmail API with Bearer token and returns messageId", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedInit = init;
      return new Response(JSON.stringify({ id: "gmail-msg-123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const res = await sendGmail(
      { to: "admin@tamara-design.biz", subject: "פנייה חדשה", text: "פירוט הפנייה" },
      {
        getAccessToken: async () => "ya29.fake-token",
        fetch: fetchMock as unknown as typeof fetch,
      },
    );

    expect(res).toEqual({ ok: true, messageId: "gmail-msg-123" });
    expect(capturedUrl).toBe(GMAIL_SEND_ENDPOINT);
    expect(capturedInit?.method).toBe("POST");
    expect((capturedInit?.headers as Record<string, string>).authorization).toBe("Bearer ya29.fake-token");
    const parsedBody = JSON.parse(String(capturedInit?.body)) as { raw: string };
    expect(typeof parsedBody.raw).toBe("string");
    expect(parsedBody.raw.length).toBeGreaterThan(20);
  });

  it("returns structured api_error on non-2xx response without logging PII", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(async () => new Response("forbidden", { status: 403 }));

    const res = await sendGmail(
      { to: "secret.person@example.com", subject: "סודי", text: "050-1234567" },
      {
        getAccessToken: async () => "ya29.fake-token",
        fetch: fetchMock as unknown as typeof fetch,
      },
    );

    expect(res).toEqual({ ok: false, reason: "api_error", status: 403 });
    const logged = errSpy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("secret.person@example.com");
    expect(logged).not.toContain("050-1234567");
    errSpy.mockRestore();
  });

  it("returns auth_failed when token acquisition throws", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await sendGmail(
      { to: "admin@tamara-design.biz", subject: "בדיקה", text: "תוכן" },
      {
        getAccessToken: async () => {
          throw new Error("bad key");
        },
      },
    );
    expect(res).toEqual({ ok: false, reason: "auth_failed" });
    errSpy.mockRestore();
  });
});

describe("notifications/gmail keyless DWD (IAM signJwt)", () => {
  const SA = "tamara-app@tamara-design.iam.gserviceaccount.com";
  const KEYLESS_ENV = { GMAIL_DWD_SERVICE_ACCOUNT: SA, GMAIL_SENDER: "admin@tamara-design.biz" };
  const MESSAGE = { to: "admin@tamara-design.biz", subject: "פנייה חדשה", text: "פירוט הפנייה" };
  const T0 = Date.UTC(2026, 11, 5, 9, 0, 0);

  type IamCall = { url: string; method: string; data: Record<string, unknown> };

  function harness(
    options: {
      iam?: (call: IamCall) => Promise<{ data: unknown }>;
      token?: () => Response | Promise<Response>;
      gmail?: () => Response;
    } = {},
  ) {
    let tokenCount = 0;
    const iamCalls: IamCall[] = [];
    const iam: IamRequester = {
      request: async <T,>(opts: IamCall) => {
        iamCalls.push(opts);
        const res = options.iam
          ? await options.iam(opts)
          : { data: { keyId: "k1", signedJwt: `signed.jwt.${iamCalls.length}` } };
        return res as { data: T };
      },
    };
    const tokenBodies: URLSearchParams[] = [];
    const gmailAuth: string[] = [];
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url) === GOOGLE_TOKEN_ENDPOINT) {
        tokenBodies.push(new URLSearchParams(String(init?.body)));
        if (options.token) return options.token();
        tokenCount++;
        return Response.json({ access_token: `ya29.keyless-${tokenCount}`, expires_in: 3600, token_type: "Bearer" });
      }
      gmailAuth.push((init?.headers as Record<string, string>).authorization ?? "");
      return options.gmail ? options.gmail() : Response.json({ id: "gmail-msg-1" });
    });
    let clock = T0;
    const deps = {
      env: KEYLESS_ENV,
      iam,
      fetch: fetchMock as unknown as typeof fetch,
      now: () => clock,
    };
    return {
      deps,
      iamCalls,
      tokenBodies,
      gmailAuth,
      fetchMock,
      advance: (ms: number) => {
        clock += ms;
      },
    };
  }

  beforeEach(() => {
    resetGmailTokenCache();
  });

  it("reads GMAIL_DWD_SERVICE_ACCOUNT and treats empty or non-address values as off", () => {
    expect(readGmailKeylessConfig({})).toBeNull();
    expect(readGmailKeylessConfig({ GMAIL_DWD_SERVICE_ACCOUNT: "" })).toBeNull();
    expect(readGmailKeylessConfig({ GMAIL_DWD_SERVICE_ACCOUNT: "off" })).toBeNull();
    expect(readGmailKeylessConfig({ GMAIL_DWD_SERVICE_ACCOUNT: ` ${SA} ` })).toEqual({
      serviceAccount: SA,
      subject: DEFAULT_GMAIL_SENDER,
    });
    expect(readGmailKeylessConfig({ GMAIL_DWD_SERVICE_ACCOUNT: SA, GMAIL_SENDER: "studio@tamara-design.biz" })).toEqual({
      serviceAccount: SA,
      subject: "studio@tamara-design.biz",
    });
  });

  it("prefers key JSON, then key e-mail plus private key, then keyless", () => {
    const json = JSON.stringify({ client_email: "json@proj.iam.gserviceaccount.com", private_key: "JSONKEY" });
    const split = { GMAIL_SERVICE_ACCOUNT_EMAIL: "split@proj.iam.gserviceaccount.com", GMAIL_SERVICE_ACCOUNT_PRIVATE_KEY: "SPLITKEY" };

    const all = resolveGmailAuthConfig({ ...KEYLESS_ENV, ...split, GMAIL_DWD_CREDENTIALS_JSON: json });
    expect(all?.mode).toBe("key");
    expect(all?.mode === "key" && all.credentials.clientEmail).toBe("json@proj.iam.gserviceaccount.com");

    const splitAndKeyless = resolveGmailAuthConfig({ ...KEYLESS_ENV, ...split });
    expect(splitAndKeyless?.mode === "key" && splitAndKeyless.credentials.clientEmail).toBe(
      "split@proj.iam.gserviceaccount.com",
    );

    expect(resolveGmailAuthConfig(KEYLESS_ENV)).toEqual({
      mode: "keyless",
      keyless: { serviceAccount: SA, subject: "admin@tamara-design.biz" },
    });
    expect(resolveGmailAuthConfig({ GMAIL_SENDER: "admin@tamara-design.biz" })).toBeNull();
  });

  it("does not use the keyless path when a key is configured", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const h = harness();
    const res = await sendGmail(MESSAGE, {
      ...h.deps,
      env: { ...KEYLESS_ENV, GMAIL_SERVICE_ACCOUNT_EMAIL: "split@proj.iam.gserviceaccount.com", GMAIL_SERVICE_ACCOUNT_PRIVATE_KEY: "not-a-pem" },
    });
    // The fake key cannot sign; what matters is that IAM was never asked.
    expect(res).toEqual({ ok: false, reason: "auth_failed" });
    expect(h.iamCalls).toHaveLength(0);
    errSpy.mockRestore();
  });

  it("signs the DWD assertion through IAM, exchanges it and sends with the delegated token", async () => {
    const h = harness();
    const res = await sendGmail(MESSAGE, h.deps);

    expect(res).toEqual({ ok: true, messageId: "gmail-msg-1" });
    expect(h.iamCalls).toHaveLength(1);
    const call = h.iamCalls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/tamara-app%40tamara-design.iam.gserviceaccount.com:signJwt",
    );
    const claims = JSON.parse(String(call.data.payload)) as Record<string, unknown>;
    const iat = Math.floor(T0 / 1000);
    expect(claims).toEqual({
      iss: SA,
      sub: "admin@tamara-design.biz",
      scope: GMAIL_SEND_SCOPE,
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp: iat + 3600,
    });

    expect(h.tokenBodies).toHaveLength(1);
    expect(h.tokenBodies[0]!.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    expect(h.tokenBodies[0]!.get("assertion")).toBe("signed.jwt.1");
    expect(h.gmailAuth).toEqual(["Bearer ya29.keyless-1"]);
  });

  it("caches the access token until shortly before it expires", async () => {
    const h = harness();
    await sendGmail(MESSAGE, h.deps);
    h.advance(50 * 60 * 1000); // 50 minutes: still more than the refresh margin left
    await sendGmail(MESSAGE, h.deps);
    expect(h.iamCalls).toHaveLength(1);
    expect(h.tokenBodies).toHaveLength(1);
    expect(h.gmailAuth).toEqual(["Bearer ya29.keyless-1", "Bearer ya29.keyless-1"]);

    h.advance(6 * 60 * 1000); // 56 minutes: inside the margin, so a fresh token
    await sendGmail(MESSAGE, h.deps);
    expect(h.iamCalls).toHaveLength(2);
    expect(h.gmailAuth[2]).toBe("Bearer ya29.keyless-2");
  });

  it("shares one token request between concurrent sends", async () => {
    const h = harness();
    const results = await Promise.all([sendGmail(MESSAGE, h.deps), sendGmail(MESSAGE, h.deps), sendGmail(MESSAGE, h.deps)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(h.iamCalls).toHaveLength(1);
    expect(h.tokenBodies).toHaveLength(1);
  });

  it("drops the cached token when Gmail answers 401", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let gmailStatus = 401;
    const h = harness({
      gmail: () => (gmailStatus === 401 ? new Response("unauthorized", { status: 401 }) : Response.json({ id: "m2" })),
    });
    expect(await sendGmail(MESSAGE, h.deps)).toEqual({ ok: false, reason: "api_error", status: 401 });
    gmailStatus = 200;
    expect(await sendGmail(MESSAGE, h.deps)).toEqual({ ok: true, messageId: "m2" });
    expect(h.iamCalls).toHaveLength(2);
    errSpy.mockRestore();
  });

  it("returns auth_failed without throwing when signJwt is refused, and logs no personal data", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const h = harness({
      iam: async () => {
        throw Object.assign(new Error(`Permission denied on ${SA} for secret.person@example.com`), { status: 403 });
      },
    });
    const res = await sendGmail({ to: "secret.person@example.com", subject: "סודי", text: "050-1234567" }, h.deps);

    expect(res).toEqual({ ok: false, reason: "auth_failed" });
    expect(h.fetchMock).not.toHaveBeenCalled();
    const logged = errSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("sign_jwt");
    expect(logged).toContain("403");
    expect(logged).not.toContain("secret.person@example.com");
    expect(logged).not.toContain("סודי");
    expect(logged).not.toContain("050-1234567");
    errSpy.mockRestore();
  });

  it("returns auth_failed when signJwt answers without a signed JWT", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const h = harness({ iam: async () => ({ data: {} }) });
    expect(await sendGmail(MESSAGE, h.deps)).toEqual({ ok: false, reason: "auth_failed" });
    expect(h.fetchMock).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it("returns auth_failed when the token exchange is refused, logging only the OAuth error code", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const h = harness({
      token: () =>
        Response.json(
          { error: "unauthorized_client", error_description: "Client is unauthorized for admin@tamara-design.biz" },
          { status: 401 },
        ),
    });
    const res = await sendGmail({ to: "secret.person@example.com", subject: "סודי", text: "תוכן" }, h.deps);

    expect(res).toEqual({ ok: false, reason: "auth_failed" });
    expect(h.gmailAuth).toHaveLength(0);
    const logged = errSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("token_exchange");
    expect(logged).toContain("unauthorized_client");
    expect(logged).not.toContain("admin@tamara-design.biz");
    expect(logged).not.toContain("signed.jwt");
    expect(logged).not.toContain("secret.person@example.com");
    errSpy.mockRestore();
  });

  it("returns auth_failed on a token endpoint network error and retries on the next send", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = true;
    const h = harness({
      token: () => {
        if (fail) throw new TypeError("fetch failed");
        return Response.json({ access_token: "ya29.after-retry", expires_in: 3600 });
      },
    });
    await expect(sendGmail(MESSAGE, h.deps)).resolves.toEqual({ ok: false, reason: "auth_failed" });
    fail = false;
    await expect(sendGmail(MESSAGE, h.deps)).resolves.toEqual({ ok: true, messageId: "gmail-msg-1" });
    expect(h.iamCalls).toHaveLength(2);
    expect(h.gmailAuth).toEqual(["Bearer ya29.after-retry"]);
    errSpy.mockRestore();
  });

  it("stays not_configured without a service account (emulator and dev default)", async () => {
    const h = harness();
    const res = await sendGmail(MESSAGE, { ...h.deps, env: { GMAIL_SENDER: "admin@tamara-design.biz", GMAIL_DWD_SERVICE_ACCOUNT: "" } });
    expect(res).toEqual({ ok: false, reason: "not_configured" });
    expect(h.iamCalls).toHaveLength(0);
    expect(h.fetchMock).not.toHaveBeenCalled();
  });
});
