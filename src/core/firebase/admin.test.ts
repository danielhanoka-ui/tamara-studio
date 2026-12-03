import { afterEach, describe, expect, it, vi } from "vitest";

const initializeApp = vi.hoisted(() => vi.fn(() => ({})));
vi.mock("firebase-admin/app", () => ({
  getApps: () => [],
  initializeApp,
  applicationDefault: () => "default-credential",
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  initializeApp.mockClear();
});

describe("server Firebase project selection", () => {
  it("uses the configured Firebase project on App Hosting", async () => {
    vi.stubEnv("GCLOUD_PROJECT", "");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "tamara-design");
    // Cloud Run does not set the project environment variables at all.
    delete process.env.GCLOUD_PROJECT;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    const { adminApp } = await import("./admin");
    adminApp();
    expect(initializeApp).toHaveBeenCalledWith({ projectId: "tamara-design", credential: "default-credential" });
  });

  it("defaults to the demo project only when using an emulator", async () => {
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "localhost:8080");
    vi.stubEnv("GCLOUD_PROJECT", "");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "");
    delete process.env.GCLOUD_PROJECT;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const { adminApp } = await import("./admin");
    adminApp();
    expect(initializeApp).toHaveBeenCalledWith({ projectId: "demo-tamara" });
  });
});
