import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/test/server-only.ts", import.meta.url)),
    },
  },
  test: { include: ["src/**/*.test.ts", "src/**/*.test.tsx", "infra/**/*.test.ts"], environment: "node",
    exclude: [
      ...configDefaults.exclude,
      // Need the Firestore and Storage emulators: run by `pnpm test:rules` and `pnpm test:media`, which set these.
      ...(process.env.RULES_TEST ? [] : ["infra/rules.test.ts"]),
      ...(process.env.MEDIA_TEST ? [] : ["src/features/media/emulator.test.ts"]),
    ],
  },
});
