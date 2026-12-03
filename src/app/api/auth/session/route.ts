import { NextResponse, type NextRequest } from "next/server";
import { allowedOrigins, isAllowedOrigin, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/core/auth/allowlist";
import { exchangeIdToken } from "@/core/auth/session";
import { site } from "@/core/site";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: noStore });
}

/** CSRF: only our own origin may create or end a session. */
function originOk(req: NextRequest) {
  return isAllowedOrigin(req.headers.get("origin"), allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS));
}

const cookieBase = {
  name: SESSION_COOKIE,
  httpOnly: true,
  // Secure everywhere except the local emulator run, where the site is plain http.
  secure: !process.env.FIREBASE_AUTH_EMULATOR_HOST,
  sameSite: "lax" as const,
  path: "/",
};

export async function POST(req: NextRequest) {
  if (!originOk(req)) return json({ error: "forbidden_origin" }, 403);
  const body = (await req.json().catch(() => null)) as { idToken?: unknown } | null;
  const idToken = body?.idToken;
  if (typeof idToken !== "string" || idToken.length === 0 || idToken.length > 8192) {
    return json({ error: "invalid_request" }, 400);
  }

  const result = await exchangeIdToken(idToken);
  switch (result.status) {
    case "ok": {
      const res = json({ ok: true, role: result.role }, 200);
      res.cookies.set({ ...cookieBase, value: result.cookie, maxAge: SESSION_MAX_AGE_SECONDS });
      return res;
    }
    case "refresh":
      return json({ refresh: true }, 202);
    case "not_authorised":
      return json({ error: "not_authorised" }, 403);
    default:
      return json({ error: "invalid_token" }, 401);
  }
}

export async function DELETE(req: NextRequest) {
  if (!originOk(req)) return json({ error: "forbidden_origin" }, 403);
  const res = json({ ok: true }, 200);
  res.cookies.set({ ...cookieBase, value: "", maxAge: 0 });
  return res;
}
