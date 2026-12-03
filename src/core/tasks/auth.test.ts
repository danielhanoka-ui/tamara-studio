import { describe, expect, it, vi } from "vitest";
import {
  authorizeTaskRequest,
  DEV_TASK_SECRET,
  DEV_TASK_SECRET_HEADER,
  isDevTaskMode,
  requireTaskCaller,
  taskAuthConfigFromEnv,
  type OidcVerifier,
  type TaskAuthConfig,
} from "./auth";

const AUD = "https://tamara-design.biz";
const SA = "tamara-tasks@tamara-studio.iam.gserviceaccount.com";
const prod: TaskAuthConfig = { audience: AUD, serviceAccountEmail: SA, devMode: false };

function fakeVerifier(claims: Record<string, { email?: string; emailVerified?: boolean }>): OidcVerifier & { calls: [string, string][] } {
  const calls: [string, string][] = [];
  return {
    calls,
    async verify(token, audience) {
      calls.push([token, audience]);
      const c = claims[token];
      if (!c) throw new Error("invalid token");
      return c;
    },
  };
}

const withHeaders = (h: Record<string, string>) => new Request("http://localhost/api/tasks/image", { method: "POST", headers: h });

describe("authorizeTaskRequest (OIDC)", () => {
  const verifier = fakeVerifier({
    good: { email: SA, emailVerified: true },
    "good-upper": { email: SA.toUpperCase(), emailVerified: true },
    other: { email: "someone@example.com", emailVerified: true },
    unverified: { email: SA, emailVerified: false },
    noemail: {},
  });

  it("accepts a valid token from the configured service account and passes the audience through", async () => {
    const r = await authorizeTaskRequest(withHeaders({ authorization: "Bearer good" }), verifier, prod);
    expect(r).toEqual({ ok: true, via: "oidc" });
    expect(verifier.calls.at(-1)).toEqual(["good", AUD]);
    expect(await authorizeTaskRequest(withHeaders({ authorization: "bearer good-upper" }), verifier, prod)).toEqual({ ok: true, via: "oidc" });
  });

  it.each([
    ["no header", {}],
    ["wrong scheme", { authorization: "Basic good" }],
    ["unknown token", { authorization: "Bearer nope" }],
    ["another service account", { authorization: "Bearer other" }],
    ["unverified e-mail", { authorization: "Bearer unverified" }],
    ["no e-mail claim", { authorization: "Bearer noemail" }],
  ])("refuses %s", async (_name, headers) => {
    expect(await authorizeTaskRequest(withHeaders(headers), verifier, prod)).toEqual({ ok: false, status: 401 });
  });

  it("fails closed when audience or service account is not configured", async () => {
    const req = () => withHeaders({ authorization: "Bearer good" });
    expect(await authorizeTaskRequest(req(), verifier, { devMode: false, serviceAccountEmail: SA })).toEqual({ ok: false, status: 503 });
    expect(await authorizeTaskRequest(req(), verifier, { devMode: false, audience: AUD })).toEqual({ ok: false, status: 503 });
  });

  it("ignores the dev secret outside dev mode", async () => {
    const r = await authorizeTaskRequest(withHeaders({ [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET }), verifier, prod);
    expect(r).toEqual({ ok: false, status: 401 });
  });
});

describe("dev secret", () => {
  const dev: TaskAuthConfig = { devMode: true };
  const verifier = fakeVerifier({});

  it("is accepted in dev mode, and only with the right value", async () => {
    expect(await authorizeTaskRequest(withHeaders({ [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET }), verifier, dev)).toEqual({ ok: true, via: "dev" });
    expect(await authorizeTaskRequest(withHeaders({ [DEV_TASK_SECRET_HEADER]: "wrong" }), verifier, dev)).toEqual({ ok: false, status: 401 });
    expect(await authorizeTaskRequest(withHeaders({}), verifier, dev)).toEqual({ ok: false, status: 401 });
  });

  it("cannot be active in production, even with an emulator host set", () => {
    expect(isDevTaskMode({ NODE_ENV: "production", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" })).toBe(false);
    expect(taskAuthConfigFromEnv({ NODE_ENV: "production", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" }).devMode).toBe(false);
  });

  it("is off when there is no emulator host", () => {
    expect(isDevTaskMode({ NODE_ENV: "development" })).toBe(false);
    expect(isDevTaskMode({} as NodeJS.ProcessEnv)).toBe(false);
  });

  it("is on only for an emulator outside production", () => {
    expect(isDevTaskMode({ NODE_ENV: "development", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" })).toBe(true);
    expect(isDevTaskMode({ NODE_ENV: "test", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" })).toBe(true);
  });

  it("end to end: a production environment refuses the dev header with 401/503, never 200", async () => {
    const prev = { n: process.env.NODE_ENV, e: process.env.FIRESTORE_EMULATOR_HOST, a: process.env.TASKS_OIDC_AUDIENCE, s: process.env.TASKS_SERVICE_ACCOUNT_EMAIL };
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    vi.stubEnv("TASKS_OIDC_AUDIENCE", AUD);
    vi.stubEnv("TASKS_SERVICE_ACCOUNT_EMAIL", SA);
    try {
      const res = await requireTaskCaller(withHeaders({ [DEV_TASK_SECRET_HEADER]: DEV_TASK_SECRET }), { verifier: fakeVerifier({}) });
      expect(res?.status).toBe(401);
    } finally {
      vi.unstubAllEnvs();
      expect(process.env.NODE_ENV).toBe(prev.n);
    }
  });
});

describe("requireTaskCaller", () => {
  it("returns null for an allowed caller and a bodiless response otherwise", async () => {
    const verifier = fakeVerifier({ good: { email: SA, emailVerified: true } });
    expect(await requireTaskCaller(withHeaders({ authorization: "Bearer good" }), { verifier, config: prod })).toBeNull();
    const denied = await requireTaskCaller(withHeaders({}), { verifier, config: prod });
    expect(denied?.status).toBe(401);
    expect(await denied?.text()).toBe("");
  });
});
