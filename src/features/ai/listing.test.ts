import { describe, expect, it, vi } from "vitest";
import {
  AiListingError,
  DEFAULT_TEMPERATURE,
  generateProductListing,
  handleAdminAiListing,
  MAX_OUTPUT_TOKENS,
} from "./listing";

describe("generateProductListing", () => {
  it("calls Vertex AI in europe-west4 with cost-safe guardrails and returns validated Hebrew listing", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: "מגש נוי עגול בגוון בורדו!",
                      description: "אני יוצקת כל מגש ביד מאפוקסי בגימור מט. אפשר להניח עליו נרות או תכשיטים!",
                      tags: ["מגש נוי", "עבודת יד", "אפוקסי"],
                      alt: "מגש עגול בעבודת יד בגוון בורדו על שולחן בהיר!",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const result = await generateProductListing(
      {
        productType: "handmade",
        material: "אפוקסי",
        dimensions: "קוטר 22 ס״מ",
        colors: ["בורדו", "זהב"],
      },
      {
        projectId: "tamara-prod",
        getAccessToken: async () => "ya29.test-token",
        fetchFn,
      },
    );

    // Exclamation marks are stripped as a safety net per Tamara's copy rules.
    expect(result).toEqual({
      name: "מגש נוי עגול בגוון בורדו.",
      description: "אני יוצקת כל מגש ביד מאפוקסי בגימור מט. אפשר להניח עליו נרות או תכשיטים.",
      tags: ["מגש נוי", "עבודת יד", "אפוקסי"],
      alt: "מגש עגול בעבודת יד בגוון בורדו על שולחן בהיר.",
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe(
      "https://europe-west4-aiplatform.googleapis.com/v1/projects/tamara-prod/locations/europe-west4/publishers/google/models/gemini-2.0-flash-001:generateContent",
    );
    expect(init.headers.authorization).toBe("Bearer ya29.test-token");

    const body = JSON.parse(init.body as string);
    expect(body.generationConfig).toEqual({
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      temperature: DEFAULT_TEMPERATURE,
      responseMimeType: "application/json",
    });
    expect(body.systemInstruction.parts[0].text).toContain("בגוף ראשון");
    expect(body.systemInstruction.parts[0].text).toContain("בסימני קריאה");
  });

  it("includes inlineData when an image is provided", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '```json\n{"name":"כלי לנר","description":"אני מכינה את הכלי בעבודת יד.","tags":["נר"],"alt":"כלי לנר"}\n```',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const res = await generateProductListing(
      {
        productType: "handmade",
        imageBase64: "AAAA",
        imageMimeType: "image/webp",
      },
      {
        projectId: "tamara-prod",
        model: "gemini-2.0-flash-001",
        getAccessToken: async () => "tok",
        fetchFn,
      },
    );

    expect(res.name).toBe("כלי לנר");
    const body = JSON.parse(fetchFn.mock.calls[0]![1].body as string);
    expect(body.contents[0].parts).toHaveLength(2);
    expect(body.contents[0].parts[1]).toEqual({
      inlineData: { mimeType: "image/webp", data: "AAAA" },
    });
  });

  it("throws typed errors for unconfigured project, timeout, upstream HTTP errors, and bad JSON", async () => {
    const prevProject = process.env.GCLOUD_PROJECT;
    const prevGoogle = process.env.GOOGLE_CLOUD_PROJECT;
    const prevVertex = process.env.VERTEX_AI_PROJECT_ID;
    delete process.env.GCLOUD_PROJECT;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.VERTEX_AI_PROJECT_ID;

    try {
      await expect(generateProductListing({ productType: "handmade" })).rejects.toSatisfy(
        (err: unknown) => err instanceof AiListingError && err.kind === "unconfigured",
      );
    } finally {
      if (prevProject !== undefined) process.env.GCLOUD_PROJECT = prevProject;
      if (prevGoogle !== undefined) process.env.GOOGLE_CLOUD_PROJECT = prevGoogle;
      if (prevVertex !== undefined) process.env.VERTEX_AI_PROJECT_ID = prevVertex;
    }

    const timeoutErr = new DOMException("Timed out", "TimeoutError");
    await expect(
      generateProductListing(
        { productType: "handmade" },
        {
          projectId: "p",
          getAccessToken: async () => "t",
          fetchFn: vi.fn().mockRejectedValue(timeoutErr),
        },
      ),
    ).rejects.toSatisfy((err: unknown) => err instanceof AiListingError && err.kind === "timeout");

    await expect(
      generateProductListing(
        { productType: "handmade" },
        {
          projectId: "p",
          getAccessToken: async () => "t",
          fetchFn: vi.fn().mockResolvedValue(new Response("err", { status: 500 })),
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof AiListingError && err.kind === "upstream_error" && err.status === 500,
    );

    await expect(
      generateProductListing(
        { productType: "handmade" },
        {
          projectId: "p",
          getAccessToken: async () => "t",
          fetchFn: vi.fn().mockResolvedValue(
            new Response(
              JSON.stringify({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }),
              { status: 200 },
            ),
          ),
        },
      ),
    ).rejects.toSatisfy((err: unknown) => err instanceof AiListingError && err.kind === "invalid_response");
  });
});

describe("handleAdminAiListing", () => {
  it("checks Origin, session, and payload before invoking Vertex AI", async () => {
    const origins = ["https://tamara-design.biz"];

    const badOrigin = await handleAdminAiListing(
      new Request("https://tamara-design.biz/api/admin/ai-listing", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({ productType: "handmade" }),
      }),
      { getUser: async () => ({ role: "owner" }), origins },
    );
    expect(badOrigin.status).toBe(403);

    const noSession = await handleAdminAiListing(
      new Request("https://tamara-design.biz/api/admin/ai-listing", {
        method: "POST",
        headers: { origin: "https://tamara-design.biz" },
        body: JSON.stringify({ productType: "handmade" }),
      }),
      { getUser: async () => null, origins },
    );
    expect(noSession.status).toBe(401);

    const badBody = await handleAdminAiListing(
      new Request("https://tamara-design.biz/api/admin/ai-listing", {
        method: "POST",
        headers: { origin: "https://tamara-design.biz", "content-type": "application/json" },
        body: JSON.stringify({ productType: "handmade", imageBase64: "AAAA" }),
      }),
      { getUser: async () => ({ role: "owner" }), origins },
    );
    expect(badBody.status).toBe(400);

    const ok = await handleAdminAiListing(
      new Request("https://tamara-design.biz/api/admin/ai-listing", {
        method: "POST",
        headers: { origin: "https://tamara-design.biz", "content-type": "application/json" },
        body: JSON.stringify({ productType: "handmade", material: "גבס" }),
      }),
      {
        getUser: async () => ({ role: "owner" }),
        origins,
        vertex: {
          projectId: "tamara-prod",
          getAccessToken: async () => "tok",
          fetchFn: vi.fn().mockResolvedValue(
            new Response(
              JSON.stringify({
                candidates: [
                  {
                    content: {
                      parts: [
                        {
                          text: JSON.stringify({
                            name: "קערת גבס",
                            description: "אני יוצקת את הקערה בסטודיו.",
                            tags: ["גבס"],
                            alt: "קערת גבס לבנה",
                          }),
                        },
                      ],
                    },
                  },
                ],
              }),
              { status: 200 },
            ),
          ),
        },
      },
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({
      name: "קערת גבס",
      description: "אני יוצקת את הקערה בסטודיו.",
      tags: ["גבס"],
      alt: "קערת גבס לבנה",
    });
  });
});
