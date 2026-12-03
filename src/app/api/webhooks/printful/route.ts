import { handlePrintfulWebhook } from "@/features/printful/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Printful webhook receiver. Verifies X-PF-Signature HMAC-SHA256 and deduplicates events. */
export async function POST(request: Request) {
  return handlePrintfulWebhook(request);
}
