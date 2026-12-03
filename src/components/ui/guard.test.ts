/**
 * Guard for the design-system rules (CONTRIBUTING.md rules 3 and 4, docs/02 sections 2.4 to 2.6): in src/components/ui
 * no physical-direction utilities, no hard-coded hex colours, no shadows, gradients, blur, large radii or pills,
 * no all-caps or tracking, no handwriting font, and none of the temporary alias utilities. Runs with `pnpm test`.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = fileURLToPath(new URL(".", import.meta.url));
const files = readdirSync(dir).filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith(".test.ts"));

/** The only files that may draw a full circle with `rounded-full`: the colour swatch and its check mark. The seal
 * and the status marks are SVG shapes and need no radius. */
const roundAllowed = ["ColorDrop.tsx"];

// Tailwind class tokens only: preceded by start, whitespace, a quote, a backtick or a variant colon.
const B = "(?:^|[\\s\"'`:])";
const physical = new RegExp(`${B}-?(?:ml|mr|pl|pr|left|right|scroll-ml|scroll-mr|scroll-pl|scroll-pr|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br)-[\\w[(.]`);
const physicalAlign = new RegExp(`${B}text-(?:left|right)\\b`);
const hex = /#[0-9a-fA-F]{3,8}\b/;

// Bare utilities (`rounded`, `shadow`, `blur`) are also English words, so they count only inside a string literal.
const bare = (words: string) => new RegExp(`["'\`][^"'\`]*?(?<=["'\`\\s:])(?:${words})(?=[\\s"'\`])`);
const shadow = new RegExp(`${B}(?:(?:shadow|drop-shadow|inset-shadow|text-shadow)-[\\w[\\](./-]+|ring(?:-offset)?-[\\w[(.])|${bare("shadow").source}`);
const radius = new RegExp(`${B}rounded-(?!none\\b|control\\b|full\\b)[\\w[\\](./-]+|${bare("rounded").source}`);
const roundFull = new RegExp(`${B}rounded-full\\b`);
const gradient = new RegExp(`${B}(?:bg-gradient|bg-linear|bg-radial|bg-conic|from|via|to)-[\\w[(.]`);
const blur = new RegExp(`${B}(?:backdrop-blur|blur|backdrop-filter)-[\\w[(.]+|${bare("blur|backdrop-blur").source}`);
const caps = new RegExp(`${B}(?:uppercase|tracking-[\\w[\\](.-]+)(?=[\\s"'\`]|$)`);
const hand = /font-hand\b|--font-hand\b/;
// The temporary alias utilities of docs/02 section 2.4, as any utility (bg-, text-, border-, fill-, …) or variable.
const aliasNames = "plaster|linen|sand|ink-soft|clay|clay-deep|wa|honey|sage|sky|brass|brass-deep|ok|err";
const alias = new RegExp(`${B}-?[a-z]+(?:-[a-z]+)*?-(?:${aliasNames})(?:/[\\d.]+)?(?=[\\s"'\`]|$)|${B}(?:rounded-card|rounded-pill|rounded-field|shadow-float|ease-studio)\\b|--(?:${aliasNames}|r-card|r-field|r-pill|shadow-float|t-fast|t-base|t-slow)\\b`);

function offending(re: RegExp, only?: (f: string) => boolean) {
  const hits: string[] = [];
  for (const f of files.filter(only ?? (() => true))) {
    readFileSync(join(dir, f), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (re.test(line)) hits.push(`${f}:${i + 1}: ${line.trim()}`);
      });
  }
  return hits;
}

describe("src/components/ui guard", () => {
  it("finds the component files", () => {
    expect(files.length).toBeGreaterThan(10);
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

  it("uses only the 2px control radius, and full circles only where listed", () => {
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

  it("the regexes catch what they should", () => {
    for (const bad of ['className="ml-2"', "x pr-4", "md:left-0", '"text-right"', "'-mr-1'", "border-l-2"]) {
      expect(physical.test(bad) || physicalAlign.test(bad)).toBe(true);
    }
    for (const ok of ['className="ms-2"', "pe-4", "start-0", "text-start", "html-left-out", "bottom-0", "rounded-pill"]) {
      expect(physical.test(ok) || physicalAlign.test(ok)).toBe(false);
    }
    expect(hex.test('fill="#2A2320"')).toBe(true);

    for (const bad of ['"shadow-float"', "x shadow-md", "\"hover:shadow\"", "ring-2", "ring-offset-plaster", "drop-shadow-sm"]) expect(shadow.test(bad), bad).toBe(true);
    for (const ok of ["box-shadow: none", "outline-2", "border-line"]) expect(shadow.test(ok), ok).toBe(false);

    for (const bad of ['"rounded"', "x rounded-lg", "rounded-card", "rounded-pill", "md:rounded-2xl", "rounded-[3px]", "rounded-s-md"]) expect(radius.test(bad), bad).toBe(true);
    for (const ok of ["rounded-none", "rounded-control", "rounded-full", "a rounded card"]) expect(radius.test(ok), ok).toBe(false);
    expect(roundFull.test('"rounded-full"')).toBe(true);

    for (const bad of ["bg-gradient-to-r", "bg-linear-to-b", "from-honey", "to-transparent", "via-white"]) expect(gradient.test(bad), bad).toBe(true);
    for (const ok of ["top-2", "touch-none", "auto-cols-fr", "linear-gradient(black, black)"]) expect(gradient.test(ok), ok).toBe(false);

    for (const bad of ["backdrop-blur-sm", '"blur"', "x blur-md"]) expect(blur.test(` ${bad}`), bad).toBe(true);
    for (const bad of ["uppercase", "tracking-wide", "tracking-[0.1em]"]) expect(caps.test(` ${bad}`), bad).toBe(true);
    expect(hand.test("font-hand")).toBe(true);

    for (const bad of [" bg-plaster", " text-ink-soft", " bg-clay", " bg-wa", " bg-honey", " bg-sage", " bg-sky", " border-sand", " rounded-card", " rounded-pill", " shadow-float", " ease-studio", " text-err", " bg-linen", " bg-plaster/95", "var(--sand)", "duration-(--t-fast)"]) {
      expect(alias.test(bad), bad).toBe(true);
    }
    for (const ok of [" bg-paper", " text-fg-2", " text-error", " bg-blush", " border-line", " text-ink/70", " bg-rose", " ease-print", " duration-(--t)"]) {
      expect(alias.test(ok), ok).toBe(false);
    }
  });
});
