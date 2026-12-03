/**
 * Style guard for the working screens (CONTRIBUTING.md rules 3 and 4, docs/02 sections 2.4 to 2.6). It applies the regexes
 * of src/components/ui/guard.test.ts to every file of the inquiry, consent, admin and working-page code: no
 * physical-direction utilities, no hex colours, no shadows, gradients, blur, large radii or pills, no all-caps or
 * tracking, no handwriting font, and none of the temporary alias utilities. Runs with `pnpm test`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url)); // src/

/** Directories (recursive) and single files this restyle owns. */
const owned = [
  "features/inquiry",
  "features/consent",
  "features/admin",
  "features/working",
  "app/admin",
  "app/(site)/custom",
  "app/(site)/list",
  "app/(site)/i",
  "app/(site)/terms",
  "app/(site)/privacy",
  "app/(site)/returns",
  "app/(site)/accessibility",
  "app/dev/inquiry",
  // The request forms live in the catalog feature, which is otherwise not ours.
  "features/catalog/CustomRequest.tsx",
  "features/catalog/EventsRequest.tsx",
  "features/catalog/fields.tsx",
];

function walk(path: string): string[] {
  const full = join(root, path);
  if (!existsSync(full)) return [];
  if (statSync(full).isFile()) return [full];
  return readdirSync(full, { withFileTypes: true }).flatMap((e) => {
    const rel = join(path, e.name);
    return e.isDirectory() ? walk(rel) : [join(root, rel)];
  });
}

const files = owned.flatMap(walk).filter((f) => /\.(tsx|css)$/.test(f) && !/\.test\.tsx?$/.test(f));

// Tailwind class tokens only: preceded by start, whitespace, a quote, a backtick or a variant colon.
const B = "(?:^|[\\s\"'`:])";
const physical = new RegExp(`${B}-?(?:ml|mr|pl|pr|left|right|scroll-ml|scroll-mr|scroll-pl|scroll-pr|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br)-[\\w[(.]`);
const physicalAlign = new RegExp(`${B}text-(?:left|right)\\b`);
const hex = /#[0-9a-fA-F]{3,8}\b/;

const bare = (words: string) => new RegExp(`["'\`][^"'\`]*?(?<=["'\`\\s:])(?:${words})(?=[\\s"'\`])`);
const shadow = new RegExp(`${B}(?:(?:shadow|drop-shadow|inset-shadow|text-shadow)-[\\w[\\](./-]+|ring(?:-offset)?-[\\w[(.])|${bare("shadow").source}`);
const radius = new RegExp(`${B}rounded-(?!none\\b|control\\b)[\\w[\\](./-]+|${bare("rounded").source}`);
const gradient = new RegExp(`${B}(?:bg-gradient|bg-linear|bg-radial|bg-conic|from|via|to)-[\\w[(.]`);
const blur = new RegExp(`${B}(?:backdrop-blur|blur|backdrop-filter)-[\\w[(.]+|${bare("blur|backdrop-blur").source}`);
const caps = new RegExp(`${B}(?:uppercase|tracking-[\\w[\\](.-]+)(?=[\\s"'\`]|$)`);
const hand = /font-hand\b|--font-hand\b/;
const aliasNames = "plaster|linen|sand|ink-soft|clay|clay-deep|wa|honey|sage|sky|brass|brass-deep|ok|err";
const alias = new RegExp(`${B}-?[a-z]+(?:-[a-z]+)*?-(?:${aliasNames})(?:/[\\d.]+)?(?=[\\s"'\`]|$)|${B}(?:rounded-card|rounded-pill|rounded-field|shadow-float|ease-studio)\\b|--(?:${aliasNames}|r-card|r-field|r-pill|shadow-float|t-fast|t-base|t-slow)\\b`);

/**
 * A hex value that is data, not styling: the browser theme colour in the viewport metadata, and the default colour
 * of a new material on the materials board (a swatch the owner picks, stored with the material).
 */
const hexData = /themeColor:|kind: "pigment", color: "#/;

function offending(re: RegExp, ignore?: RegExp) {
  const hits: string[] = [];
  for (const f of files) {
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((line, i) => {
        // Comment lines may say "left-to-right"; only code and class strings count.
        if (/^\s*(\/\/|\/\*|\*)/.test(line)) return;
        if (ignore?.test(line)) return;
        if (re.test(line)) hits.push(`${relative(root, f)}:${i + 1}: ${line.trim()}`);
      });
  }
  return hits;
}

describe("working screens guard", () => {
  it("finds the files", () => {
    expect(files.length).toBeGreaterThan(40);
  });

  it("uses logical direction utilities only", () => {
    expect(offending(physical)).toEqual([]);
    expect(offending(physicalAlign)).toEqual([]);
  });

  it("has no hard-coded hex colours", () => {
    expect(offending(hex, hexData)).toEqual([]);
  });

  it("has no shadows, rings, gradients or blur", () => {
    expect(offending(shadow)).toEqual([]);
    expect(offending(gradient)).toEqual([]);
    expect(offending(blur)).toEqual([]);
  });

  it("uses only the 2px control radius, and no circles", () => {
    expect(offending(radius)).toEqual([]);
  });

  it("has no all-caps, no tracking and no handwriting font", () => {
    expect(offending(caps)).toEqual([]);
    expect(offending(hand)).toEqual([]);
  });

  it("uses none of the temporary alias utilities", () => {
    expect(offending(alias)).toEqual([]);
  });
});
