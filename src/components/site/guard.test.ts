/**
 * The design-system guard of src/components/ui/guard.test.ts, extended to the site shell (src/components/site/**,
 * including the home sections) and to the files of src/app/(site) that compose the shell and the home page. The
 * patterns are the original guard's, copied unchanged (that file declares them locally and is not edited here);
 * the last test proves both copies agree on the same samples. Runs with `pnpm test`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = fileURLToPath(new URL(".", import.meta.url));
const appSite = join(dir, "../../app/(site)");

function walk(d: string): string[] {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = [
  ...walk(dir).filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith(".test.ts")),
  join(appSite, "layout.tsx"),
  join(appSite, "page.tsx"),
];

// ---- Patterns: identical to src/components/ui/guard.test.ts. ----
const B = "(?:^|[\\s\"'`:])";
const physical = new RegExp(`${B}-?(?:ml|mr|pl|pr|left|right|scroll-ml|scroll-mr|scroll-pl|scroll-pr|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br)-[\\w[(.]`);
const physicalAlign = new RegExp(`${B}text-(?:left|right)\\b`);
const hex = /#[0-9a-fA-F]{3,8}\b/;
const bare = (words: string) => new RegExp(`["'\`][^"'\`]*?(?<=["'\`\\s:])(?:${words})(?=[\\s"'\`])`);
const shadow = new RegExp(`${B}(?:(?:shadow|drop-shadow|inset-shadow|text-shadow)-[\\w[\\](./-]+|ring(?:-offset)?-[\\w[(.])|${bare("shadow").source}`);
const radius = new RegExp(`${B}rounded-(?!none\\b|control\\b|full\\b)[\\w[\\](./-]+|${bare("rounded").source}`);
const roundFull = new RegExp(`${B}rounded-full\\b`);
const gradient = new RegExp(`${B}(?:bg-gradient|bg-linear|bg-radial|bg-conic|from|via|to)-[\\w[(.]`);
const blur = new RegExp(`${B}(?:backdrop-blur|blur|backdrop-filter)-[\\w[(.]+|${bare("blur|backdrop-blur").source}`);
const caps = new RegExp(`${B}(?:uppercase|tracking-[\\w[\\](.-]+)(?=[\\s"'\`]|$)`);
const hand = /font-hand\b|--font-hand\b/;
const aliasNames = "plaster|linen|sand|ink-soft|clay|clay-deep|wa|honey|sage|sky|brass|brass-deep|ok|err";
const alias = new RegExp(`${B}-?[a-z]+(?:-[a-z]+)*?-(?:${aliasNames})(?:/[\\d.]+)?(?=[\\s"'\`]|$)|${B}(?:rounded-card|rounded-pill|rounded-field|shadow-float|ease-studio)\\b|--(?:${aliasNames}|r-card|r-field|r-pill|shadow-float|t-fast|t-base|t-slow)\\b`);
// ---- Extra for the shell: CSS declarations the class patterns cannot see. ----
const cssEffects = /(?:^|[\s;{])(?:box-shadow|text-shadow|filter|backdrop-filter|text-transform|letter-spacing)\s*:/;
const cssGradient = /(?:linear|radial|conic)-gradient\(/;

function offending(re: RegExp, only?: (f: string) => boolean) {
  const hits: string[] = [];
  for (const f of files.filter(only ?? (() => true))) {
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (re.test(line)) hits.push(`${relative(dir, f)}:${i + 1}: ${line.trim()}`);
      });
  }
  return hits;
}

describe("src/components/site and the home page guard", () => {
  it("finds the shell and home files", () => {
    const names = files.map((f) => relative(dir, f));
    for (const f of ["SiteHeader.tsx", "SiteFooter.tsx", "Logo.tsx", "site.css", "home/Hero.tsx", "home/sections.tsx", "../../app/(site)/page.tsx", "../../app/(site)/layout.tsx"]) {
      expect(names).toContain(f);
    }
  });

  it("uses logical direction utilities only", () => {
    expect(offending(physical)).toEqual([]);
    expect(offending(physicalAlign)).toEqual([]);
  });

  it("has no hard-coded hex colours", () => {
    expect(offending(hex)).toEqual([]);
  });

  it("has no shadows, rings, gradients or blur", () => {
    expect(offending(shadow)).toEqual([]);
    expect(offending(gradient)).toEqual([]);
    expect(offending(blur)).toEqual([]);
    expect(offending(cssEffects, (f) => f.endsWith(".css"))).toEqual([]);
    expect(offending(cssGradient, (f) => f.endsWith(".css"))).toEqual([]);
  });

  it("uses only the 2px control radius and no full circles", () => {
    expect(offending(radius)).toEqual([]);
    expect(offending(roundFull)).toEqual([]);
  });

  it("has no all-caps, no tracking and no handwriting font", () => {
    expect(offending(caps)).toEqual([]);
    expect(offending(hand)).toEqual([]);
  });

  it("uses none of the temporary alias utilities", () => {
    expect(offending(alias)).toEqual([]);
  });

  it("the copied patterns behave as the original guard's", () => {
    for (const bad of ['className="ml-2"', "x pr-4", "md:left-0", '"text-right"', "'-mr-1'", "border-l-2"]) expect(physical.test(bad) || physicalAlign.test(bad), bad).toBe(true);
    for (const ok of ['className="ms-2"', "pe-4", "start-0", "text-start", "bottom-0", "end-[6%]"]) expect(physical.test(ok) || physicalAlign.test(ok), ok).toBe(false);
    for (const bad of ['"shadow-float"', "ring-2", "drop-shadow-sm"]) expect(shadow.test(bad), bad).toBe(true);
    for (const bad of ['"rounded"', "x rounded-lg", "rounded-[3px]"]) expect(radius.test(bad), bad).toBe(true);
    expect(radius.test(" rounded-control")).toBe(false);
    for (const bad of ["bg-gradient-to-b", "from-plaster/85", "via-plaster/30"]) expect(gradient.test(` ${bad}`), bad).toBe(true);
    for (const bad of [" uppercase", " tracking-[0.18em]"]) expect(caps.test(bad), bad).toBe(true);
    for (const bad of [" bg-honey", " text-ink-soft", " border-sand/80", " text-clay-deep", " bg-plaster/95", " font-hand"]) expect(alias.test(bad) || hand.test(bad), bad).toBe(true);
    for (const ok of [" bg-paper", " text-fg-2", " bg-ink", " text-paper", " border-line", " decoration-line-strong"]) expect(alias.test(ok), ok).toBe(false);
    expect(cssEffects.test("  letter-spacing: 0.1em;")).toBe(true);
    expect(cssEffects.test("  border-block-end: 1px solid var(--g-line);")).toBe(false);
    expect(cssGradient.test("mask: linear-gradient(black, black)")).toBe(true);
  });
});
