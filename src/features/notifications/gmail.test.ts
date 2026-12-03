import { describe, expect, it, vi } from "vitest";
import {
  buildRawGmailMessage,
  DEFAULT_GMAIL_SENDER,
  encodeMimeWord,
  GMAIL_SEND_ENDPOINT,
  readGmailDwdCredentials,
  sendGmail,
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
