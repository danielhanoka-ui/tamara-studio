import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTaskCaller } from "@/core/tasks/auth";
import { firebaseMediaStorage } from "./storage";
import { ImageTaskError, runImageTask, type MediaStorage } from "./task";

export const ImageTaskBody = z.object({ path: z.string().min(1).max(200) });

/**
 * Runs the image task for `path` and maps the outcome to a reply: 200 `{ path, width, height, dominantColor, variants }`,
 * 400 bad path, 404 no such upload, 422 not a usable image (with a `code`), 500 anything else. Shared by the
 * Cloud Tasks route and the staff route (staff.ts).
 */
export async function imageTaskResponse(path: string, storage: MediaStorage, log: string): Promise<Response> {
  try {
    const result = await runImageTask(path, storage);
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof ImageTaskError) {
      const f = e.failure;
      if (f.kind === "bad_request") return NextResponse.json({ error: "bad_request" }, { status: 400 });
      if (f.kind === "not_found") return NextResponse.json({ error: "not_found" }, { status: 404 });
      return NextResponse.json({ error: "rejected", code: f.code }, { status: 422 });
    }
    console.error(`[${log}] failed`, e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}

/**
 * Body of `POST /api/tasks/image`: `{ "path": "uploads/products/<id>/<unique-name>.jpg" }`. Re-encodes the image
 * without metadata and writes AVIF and WebP variants to the media bucket (see README.md). Replies 200 with
 * `{ path, width, height, dominantColor, variants }`. 4xx replies are permanent (Cloud Tasks should not retry
 * them); a 5xx is retried. `storage` is injectable for the emulator test.
 */
export async function handleImageTask(request: Request, storage: () => MediaStorage = firebaseMediaStorage): Promise<Response> {
  const denied = await requireTaskCaller(request);
  if (denied) return denied;

  const parsed = ImageTaskBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  return imageTaskResponse(parsed.data.path, storage(), "tasks/image");
}
