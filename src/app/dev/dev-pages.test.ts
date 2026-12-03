import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("/dev pages", () => {
  it("every one answers 404 in a production build", () => {
    const pages = readdirSync("src/app/dev", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `src/app/dev/${d.name}/page.tsx`);
    expect(pages.length).toBeGreaterThanOrEqual(2);
    for (const p of pages) expect(readFileSync(p, "utf8"), p).toMatch(/if \(process\.env\.NODE_ENV === "production"\) notFound\(\);/);
  });
});
