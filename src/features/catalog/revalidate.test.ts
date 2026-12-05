import { describe, expect, it } from "vitest";
import { handleRevalidate, type RevalidateDeps } from "@/features/catalog/revalidate";

const ORIGIN = "https://tamara-design.biz";

function setup(user: { role: "owner" | "support" } | null = { role: "owner" }) {
  const calls: string[] = [];
  const deps: RevalidateDeps = {
    getUser: async () => user,
    revalidateTag: (tag, profile) => void calls.push(`tag ${tag} ${profile.expire}`),
    revalidatePath: (path, type) => void calls.push(`path ${path}${type ? ` ${type}` : ""}`),
    origins: [ORIGIN],
  };
  return { deps, calls };
}

const post = (body: unknown, origin: string | null = ORIGIN) =>
  new Request("https://tamara-design.biz/api/admin/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
    body: JSON.stringify(body),
  });

describe("POST /api/admin/revalidate", () => {
  it("clears the catalog data at once and the public pages, for staff from our own origin", async () => {
    const { deps, calls } = setup({ role: "support" });
    const res = await handleRevalidate(post({ slugs: ["round-epoxy-tray"] }), deps);
    expect(res.status).toBe(200);
    expect(calls).toEqual(["tag catalog 0", "path / layout", "path /p/[slug] page", "path /p/round-epoxy-tray"]);
  });

  it("with saved site copy, clears that copy and the pages showing it, and leaves the catalog alone", async () => {
    const { deps, calls } = setup();
    const res = await handleRevalidate(post({ content: ["about", "faq"] }), deps);
    expect(res.status).toBe(200);
    // The home page shows the first answered questions, so saving the FAQ refreshes it too.
    expect(calls).toEqual(["tag content:about 0", "tag content:faq 0", "path /about", "path /faq", "path /"]);
  });

  it("refuses another origin, a missing session and a malformed body, and clears nothing", async () => {
    for (const [req, deps, status] of [
      [post({}, "https://evil.example"), setup().deps, 403],
      [post({}, null), setup().deps, 403],
      [post({}), setup(null).deps, 401],
      [post({ slugs: ["../admin"] }), setup().deps, 400],
      [post({ content: ["terms"] }), setup().deps, 400],
    ] as const) {
      const calls: string[] = [];
      const res = await handleRevalidate(req, { ...deps, revalidateTag: () => void calls.push("tag"), revalidatePath: () => void calls.push("path") });
      expect(res.status).toBe(status);
      expect(calls).toEqual([]);
    }
  });
});
