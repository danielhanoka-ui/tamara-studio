import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_DATABASE_ID, firestoreDatabaseId } from "@/core/firebase/config";

describe("firestoreDatabaseId", () => {
  it("is (default) when unset or empty, and passes a named database through", () => {
    expect(firestoreDatabaseId(undefined)).toBe(DEFAULT_DATABASE_ID);
    expect(firestoreDatabaseId("")).toBe("(default)");
    expect(firestoreDatabaseId(" (default) ")).toBe("(default)");
    expect(firestoreDatabaseId("preview")).toBe("preview");
  });

  it("refuses a malformed id instead of silently using another database", () => {
    for (const bad of ["Preview", "pre view", "-preview", "ab", "preview/../x", "(other)"]) {
      expect(() => firestoreDatabaseId(bad)).toThrow(/NEXT_PUBLIC_FIRESTORE_DATABASE_ID/);
    }
  });

  it("is the only source of the database id for the server and the browser", () => {
    // Drift guard: both SDK initialisations take the id from the helper and read no env var of their own.
    for (const file of ["src/core/firebase/admin.ts", "src/core/firebase/client.ts"]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).toContain("firestoreDatabaseId()");
      expect(src, file).not.toMatch(/process\.env\.[A-Z_]*DATABASE/);
    }
    expect(readFileSync("src/core/firebase/client.ts", "utf8")).toMatch(/initializeFirestore\([^;]*databaseId/s);
  });
});
