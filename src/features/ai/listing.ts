import "server-only";
import { NextResponse } from "next/server";
import { GoogleAuth } from "google-auth-library";
import { z } from "zod";
import { allowedOrigins, isAllowedOrigin, roles, type Role } from "@/core/auth/allowlist";
import { ProductType } from "@/core/schemas";
import { site } from "@/core/site";

export const DEFAULT_VERTEX_LOCATION = "europe-west4";
export const DEFAULT_VERTEX_MODEL = "gemini-2.0-flash-001";
export const MAX_OUTPUT_TOKENS = 400;
export const DEFAULT_TEMPERATURE = 0.4;
export const DEFAULT_TIMEOUT_MS = 15_000;

export type AiListingErrorKind =
  | "unconfigured"
  | "auth_error"
  | "timeout"
  | "upstream_error"
  | "invalid_response";

export class AiListingError extends Error {
  readonly kind: AiListingErrorKind;
  readonly status?: number;

  constructor(kind: AiListingErrorKind, message: string, status?: number) {
    super(message);
    this.name = "AiListingError";
    this.kind = kind;
    this.status = status;
  }
}

export const AiListingInput = z
  .object({
    productType: ProductType.default("handmade"),
    material: z.string().trim().max(120).optional(),
    dimensions: z.string().trim().max(120).optional(),
    colors: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
    notes: z.string().trim().max(400).optional(),
    /** Optional base64-encoded product photo (no data-URL prefix), capped for cost/memory safety. */
    imageBase64: z.string().max(4_000_000).optional(),
    imageMimeType: z.enum(["image/jpeg", "image/png", "image/webp"]).optional(),
  })
  .refine((v) => !v.imageBase64 || Boolean(v.imageMimeType), {
    message: "imageMimeType is required when imageBase64 is provided",
    path: ["imageMimeType"],
  });

export type AiListingInput = z.infer<typeof AiListingInput>;

export const AiListingOutput = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(600),
  tags: z.array(z.string().trim().min(1).max(40)).max(10),
  alt: z.string().trim().min(1).max(200),
});

export type AiListingOutput = z.infer<typeof AiListingOutput>;

export const TAMARA_LISTING_SYSTEM_INSTRUCTION = [
  "את עוזרת לתמרה, בעלת סטודיו לעיצוב הבית בעבודת יד (יציקות אפוקסי, גבס ופריטים מעוצבים), לכתוב פרטי מוצר לאתר שלה בעברית.",
  "כללי קול וכתיבה מחייבים:",
  "1. עברית טבעית, חמה ומאופקת. בלי סגנון מכירתי ובלי קלישאות.",
  "2. תמרה מדברת בגוף ראשון (למשל: אני יוצקת, אני מכינה, אני בוחרת).",
  "3. פנייה למבקרים רק בשם פועל או ברבים (למשל: אפשר לבחור, להניח, להזמין), לעולם לא בלשון נקבה יחידה.",
  "4. משפטים קצרים וברורים.",
  "5. אסור להשתמש בסימני קריאה בכלל.",
  "החזירי אך ורק JSON תקין במבנה: {\"name\": string, \"description\": string, \"tags\": string[], \"alt\": string}.",
  "name: שם מוצר קצר וברור (עד 60 תווים).",
  "description: תיאור בן 2 עד 4 משפטים קצרים בגוף ראשון של תמרה (עד 450 תווים).",
  "tags: 3 עד 6 תגיות חיפוש קצרות בעברית.",
  "alt: תיאור חזותי מדויק ונגיש של התמונה/המוצר (עד 160 תווים).",
].join("\n");

export function buildListingUserPrompt(input: AiListingInput): string {
  const lines: string[] = [`סוג המוצר: ${input.productType}`];
  if (input.material) lines.push(`חומר: ${input.material}`);
  if (input.dimensions) lines.push(`מידות: ${input.dimensions}`);
  if (input.colors && input.colors.length > 0) lines.push(`גוונים: ${input.colors.join(", ")}`);
  if (input.notes) lines.push(`הערות מהסטודיו: ${input.notes}`);
  lines.push("הציעי שם, תיאור, תגיות וטקסט חלופי למוצר.");
  return lines.join("\n");
}

function stripExclamationMarks(text: string): string {
  return text.replace(/!+/g, ".").replace(/\.{2,}/g, ".").trim();
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1]!.trim() : trimmed;
}

export type VertexAiDeps = {
  projectId?: string;
  location?: string;
  model?: string;
  getAccessToken?: () => Promise<string>;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
};

async function defaultGetAccessToken(): Promise<string> {
  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const token = await auth.getAccessToken();
  if (!token) {
    throw new AiListingError("auth_error", "Failed to obtain Google Cloud access token");
  }
  return token;
}

/**
 * Generates Hebrew product listing suggestions (`{ name, description, tags, alt }`) via Vertex AI Gemini.
 * Enforces strict cost-safe guardrails (`maxOutputTokens: 400`, `temperature: 0.4`, 15s timeout).
 */
export async function generateProductListing(
  input: AiListingInput,
  deps: VertexAiDeps = {},
): Promise<AiListingOutput> {
  const projectId =
    deps.projectId ??
    process.env.VERTEX_AI_PROJECT_ID ??
    process.env.GCLOUD_PROJECT ??
    process.env.GOOGLE_CLOUD_PROJECT;

  if (!projectId) {
    throw new AiListingError("unconfigured", "Google Cloud project ID is not configured");
  }

  const location = deps.location ?? process.env.VERTEX_AI_LOCATION ?? DEFAULT_VERTEX_LOCATION;
  const model = deps.model ?? process.env.VERTEX_AI_MODEL ?? DEFAULT_VERTEX_MODEL;
  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let accessToken: string;
  try {
    accessToken = await (deps.getAccessToken ?? defaultGetAccessToken)();
  } catch (err) {
    if (err instanceof AiListingError) throw err;
    throw new AiListingError("auth_error", "Vertex AI authentication failed");
  }

  const parts: Array<Record<string, unknown>> = [{ text: buildListingUserPrompt(input) }];
  if (input.imageBase64 && input.imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: input.imageMimeType,
        data: input.imageBase64,
      },
    });
  }

  const endpoint = `https://${encodeURIComponent(location)}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(model)}:generateContent`;

  let response: Response;
  try {
    response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: TAMARA_LISTING_SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          temperature: DEFAULT_TEMPERATURE,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new AiListingError("timeout", "Vertex AI request timed out");
    }
    throw new AiListingError("upstream_error", "Vertex AI network request failed");
  }

  if (!response.ok) {
    throw new AiListingError("upstream_error", `Vertex AI returned HTTP ${response.status}`, response.status);
  }

  const envelope = (await response.json().catch(() => null)) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  } | null;

  const text = envelope?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new AiListingError("invalid_response", "Vertex AI response contained no text candidate");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJsonText(text));
  } catch {
    throw new AiListingError("invalid_response", "Vertex AI response was not valid JSON");
  }

  const validated = AiListingOutput.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiListingError("invalid_response", "Vertex AI response did not match listing schema");
  }

  return {
    name: stripExclamationMarks(validated.data.name),
    description: stripExclamationMarks(validated.data.description),
    tags: validated.data.tags.map((t) => stripExclamationMarks(t)).filter(Boolean),
    alt: stripExclamationMarks(validated.data.alt),
  };
}

export type AdminAiListingDeps = {
  getUser: () => Promise<{ role: Role } | null>;
  origins?: readonly string[];
  vertex?: VertexAiDeps;
};

const NO_STORE = { "cache-control": "no-store" };

/**
 * Handler for `POST /api/admin/ai-listing`.
 * Enforces Origin, admin session cookie, and staff role before calling Vertex AI Gemini.
 */
export async function handleAdminAiListing(
  request: Request,
  deps: AdminAiListingDeps,
): Promise<Response> {
  const origins = deps.origins ?? allowedOrigins(site.url, process.env.AUTH_EXTRA_ORIGINS);
  if (!isAllowedOrigin(request.headers.get("origin"), origins)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }

  const user = await deps.getUser();
  if (!user) return NextResponse.json({ error: "no_session" }, { status: 401, headers: NO_STORE });
  if (!roles.includes(user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const parsed = AiListingInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }

  try {
    const suggestion = await generateProductListing(parsed.data, deps.vertex);
    return NextResponse.json(suggestion, { status: 200, headers: NO_STORE });
  } catch (err) {
    if (err instanceof AiListingError) {
      console.error("[admin/ai-listing] failed", err.kind);
      const status =
        err.kind === "unconfigured" ? 503 : err.kind === "timeout" ? 504 : 502;
      return NextResponse.json({ error: err.kind }, { status, headers: NO_STORE });
    }
    console.error("[admin/ai-listing] failed", err instanceof Error ? err.name : "unknown");
    return NextResponse.json({ error: "internal" }, { status: 500, headers: NO_STORE });
  }
}
