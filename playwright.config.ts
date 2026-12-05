import { defineConfig, devices } from "@playwright/test";
import { answeredConsent } from "./e2e/answered-consent";

const PORT = 3000;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "he-IL", trace: "off", storageState: answeredConsent },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testMatch: /desktop\.spec\.ts$/ },
  ],
  webServer: {
    // Emulators, sample data and the dev server, together. Nothing here touches a real project.
    command: `firebase emulators:exec --project demo-tamara "pnpm seed && next dev -p ${PORT}"`,
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    // Never run tests against an unrelated process already listening on this port.
    reuseExistingServer: false,
    // Admin allowlist for e2e/auth.spec.ts (emulator users only).
    // The site URL is fixed here so runs behave the same with or without a local .env file.
    // The admin's browser-side Firebase (e2e/admin.spec.ts) talks to the same emulators; any config values work.
    env: {
      ADMIN_EMAILS: "owner@example.test",
      SUPPORT_EMAILS: "support@example.test",
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-tamara.firebaseapp.com",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-tamara",
      NEXT_PUBLIC_FIREBASE_APP_ID: "demo-app-id",
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "demo-tamara.firebasestorage.app",
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
      NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
      // The launch switch (src/features/seo/indexing.ts) is off unless set; e2e/consent-seo.spec.ts checks the
      // launched robots.txt. The off state is covered by src/features/seo/*.test.ts.
      SITE_INDEXING: "on",
    },
  },
});
