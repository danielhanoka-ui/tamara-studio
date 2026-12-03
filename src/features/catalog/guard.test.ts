/**
 * Style guard for the marketing and content pages (docs/02 sections 2.4 to 2.6), with the same rules and regexes as
 * src/components/ui/guard.test.ts: logical direction only, no hex colours, no shadows, rings, gradients or blur, no
 * radius above the 2px control radius (full circles only for colour swatches), no all-caps or tracking, no
 * handwriting font, none of the temporary alias utilities, and no retired collage artwork (public/graphics/TM-*).
 *
 * Covers the files this restyle owns. The form internals in this folder (CustomRequest, EventsRequest, fields) are
 * restyled with the forms and are left out here.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const formInternals = ["src/features/catalog/CustomRequest.tsx", "src/features/catalog/EventsRequest.tsx", "src/features/catalog/fields.tsx"];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const owned = [
  ...["src/app/(site)/shop", "src/app/(site)/c", "src/app/(site)/p", "src/app/(site)/about", "src/app/(site)/events", "src/app/(site)/care", "src/app/(site)/delivery", "src/app/(site)/faq", "src/features/catalog", "src/content"].flatMap((d) => walk(join(root, d))),
  ...["src/app/(site)/not-found.tsx", "src/app/not-found.tsx", "src/app/error.tsx", "src/components/site/SpillView.tsx"].map((f) => join(root, f)),
]
  .map((p) => relative(root, p))
  .filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith(".test.ts") && !formInternals.includes(f));

/** Files that may draw a full circle: the catalogue's colour swatch in the filter chips (a material colour). */
const roundAllowed = ["src/features/catalog/CatalogPage.tsx"];

// The regexes of src/components/ui/guard.test.ts, copied.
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
const collage = /graphics\/TM-|SectionHeading/;

function offending(re: RegExp, only?: (f: string) => boolean) {
  const hits: string[] = [];
  for (const f of owned.filter(only ?? (() => true))) {
    readFileSync(join(root, f), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (re.test(line)) hits.push(`${f}:${i + 1}: ${line.trim()}`);
      });
  }
  return hits;
}

describe("marketing and content pages guard", () => {
  it("finds the files", () => {
    expect(owned.length).toBeGreaterThan(20);
    expect(owned).toContain("src/content/Prose.tsx");
    expect(owned).not.toContain("src/features/catalog/fields.tsx");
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
  });

  it("uses only the 2px control radius, and full circles only for the colour swatch", () => {
    expect(offending(radius)).toEqual([]);
    expect(offending(roundFull, (f) => !roundAllowed.includes(f))).toEqual([]);
  });

  it("has no all-caps, no tracking and no handwriting font", () => {
    expect(offending(caps)).toEqual([]);
    expect(offending(hand)).toEqual([]);
  });

  it("uses none of the temporary alias utilities", () => {
    expect(offending(alias)).toEqual([]);
  });

  it("references none of the retired collage artwork or the old chip heading", () => {
    expect(offending(collage)).toEqual([]);
  });

  it("the regexes catch what they should", () => {
    expect(physical.test('className="ml-2"')).toBe(true);
    expect(physical.test('className="ms-2"')).toBe(false);
    expect(alias.test(" text-ink-soft")).toBe(true);
    expect(alias.test(" text-fg-2")).toBe(false);
    expect(radius.test("x rounded-lg")).toBe(true);
    expect(radius.test("rounded-control")).toBe(false);
    expect(collage.test('src="/graphics/TM-A05_hero.webp"')).toBe(true);
  });
});
