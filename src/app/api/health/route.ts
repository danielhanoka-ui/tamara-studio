import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uptime check endpoint (docs/06 section 6.8). Always responds without caching. */
export function GET() {
  return NextResponse.json(
    { ok: true, service: "tamara", ts: new Date().toISOString() },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
