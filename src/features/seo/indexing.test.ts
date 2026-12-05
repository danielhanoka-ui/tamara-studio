import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isIndexingEnabled, pageRobots, robotsHeaders } from "./indexing";

const OFF = { index: false, follow: false };

describe("SITE_INDEXING", () => {
  it("is on only when set to on", () => {
    expect(isIndexingEnabled({ SITE_INDEXING: "on" })).toBe(true);
    expect(isIndexingEnabled({ SITE_INDEXING: " ON " })).toBe(true);
    for (const value of [undefined, "", "off", "true", "1", "yes"]) expect(isIndexingEnabled({ SITE_INDEXING: value }), String(value)).toBe(false);
  });
});

describe("pageRobots", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("when on, leaves the page's own setting (or none) unchanged", () => {
    const on = { SITE_INDEXING: "on" };
    expect(pageRobots(undefined, on)).toBeUndefined();
    expect(pageRobots({ index: false, follow: true }, on)).toEqual({ index: false, follow: true });
    expect(pageRobots(OFF, on)).toEqual(OFF);
  });
  it("when off, is noindex, nofollow whatever the page asks for", () => {
    const off = { SITE_INDEXING: "off" };
    expect(pageRobots(undefined, off)).toEqual(OFF);
    expect(pageRobots({ index: true, follow: true }, off)).toEqual(OFF);
    expect(pageRobots({ index: false, follow: true }, off)).toEqual(OFF);
    expect(pageRobots({ index: false, follow: false, nocache: true }, off)).toEqual({ ...OFF, nocache: true });
    expect(pageRobots("index, follow", off)).toEqual(OFF);
    expect(pageRobots(undefined, {})).toEqual(OFF);
  });
  it("reads process.env by default", () => {
    vi.stubEnv("SITE_INDEXING", "on");
    expect(pageRobots()).toBeUndefined();
    vi.stubEnv("SITE_INDEXING", "off");
    expect(pageRobots()).toEqual(OFF);
  });
});

describe("X-Robots-Tag header (next.config.ts)", () => {
  const tag = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
  it("is sent while indexing is off or unset", () => {
    expect(robotsHeaders({ SITE_INDEXING: "off" })).toEqual(tag);
    expect(robotsHeaders({})).toEqual(tag);
  });
  it("is not sent when indexing is on, as before the switch", () => {
    expect(robotsHeaders({ SITE_INDEXING: "on" })).toEqual([]);
  });
  it("is always sent on a demo deployment", () => {
    expect(robotsHeaders({ SITE_INDEXING: "on", DEMO_DATA: "1" })).toEqual(tag);
    expect(robotsHeaders({ SITE_INDEXING: "on", VERCEL: "1" })).toEqual(tag);
    expect(robotsHeaders({ SITE_INDEXING: "on", VERCEL: "1", DEMO_DATA: "0" })).toEqual([]);
  });
});

/**
 * Guard: Next.js replaces a layout's `robots` with the page's own, so a page could undo the root layout's noindex.
 * Every `robots` set under src/app is therefore either a fixed `noindex, nofollow` or goes through pageRobots(),
 * and a raw robots meta tag always says noindex.
 */
describe("no page can re-enable indexing while the switch is off", () => {
  const appDir = fileURLToPath(new URL("../../app/", import.meta.url));
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
  const files = walk(appDir).filter((f) => !/\.test\.tsx?$/.test(f));

  it("finds the pages that set robots", () => {
    expect(files.filter((f) => /robots:/.test(readFileSync(f, "utf8"))).length).toBeGreaterThan(5);
  });
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    if (!/robots:|name="robots"/.test(text)) continue;
    it(relative(appDir, file), () => {
      for (const [, value] of text.matchAll(/\brobots:\s*([^\n]+)/g)) {
        expect(value, value).toMatch(/^(?:\{ index: false, follow: false\b|pageRobots\()/);
      }
      for (const [tagText] of text.matchAll(/<meta name="robots"[^>]*>/g)) expect(tagText).toContain("noindex");
    });
  }
});
