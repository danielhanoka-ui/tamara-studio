import { describe, expect, it } from "vitest";
import { allowedOrigins, decideRole, isAllowedOrigin, isRole, parseEmailList } from "./allowlist";

describe("parseEmailList", () => {
  it("handles empty input", () => {
    expect(parseEmailList(undefined)).toEqual([]);
    expect(parseEmailList("")).toEqual([]);
    expect(parseEmailList(" , ,")).toEqual([]);
  });
  it("trims, lower-cases, de-duplicates and drops non-addresses", () => {
    expect(parseEmailList(" A@x.com, b@x.com ,a@X.com, nonsense ")).toEqual(["a@x.com", "b@x.com"]);
  });
  it("accepts semicolons and whitespace as separators", () => {
    expect(parseEmailList("a@x.com;b@x.com c@x.com")).toEqual(["a@x.com", "b@x.com", "c@x.com"]);
  });
});

describe("decideRole", () => {
  const lists = { admin: ["owner@x.com"], support: ["help@x.com", "owner@x.com"] };
  it("gives owner and support by list", () => {
    expect(decideRole("owner@x.com", lists)).toBe("owner");
    expect(decideRole("HELP@x.com ", lists)).toBe("support");
  });
  it("refuses everyone else", () => {
    expect(decideRole("other@x.com", lists)).toBeNull();
    expect(decideRole("", lists)).toBeNull();
    expect(decideRole(undefined, lists)).toBeNull();
    expect(decideRole("anyone@x.com", { admin: [], support: [] })).toBeNull();
  });
  it("does not match on substrings or aliases", () => {
    expect(decideRole("xowner@x.com", lists)).toBeNull();
    expect(decideRole("owner+1@x.com", lists)).toBeNull();
  });
});

describe("isRole", () => {
  it("accepts only owner and support", () => {
    expect(isRole("owner")).toBe(true);
    expect(isRole("support")).toBe(true);
    expect(isRole("admin")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
});

describe("origin check", () => {
  const allowed = allowedOrigins("https://tamara-design.biz/path", "https://preview.hosted.app, bad url");
  it("normalises to origins", () => {
    expect(allowed).toEqual(["https://tamara-design.biz", "https://preview.hosted.app"]);
  });
  it("requires an allowed Origin header", () => {
    expect(isAllowedOrigin("https://tamara-design.biz", allowed)).toBe(true);
    expect(isAllowedOrigin("https://evil.example", allowed)).toBe(false);
    expect(isAllowedOrigin(null, allowed)).toBe(false);
    expect(isAllowedOrigin("null", allowed)).toBe(false);
  });
});
