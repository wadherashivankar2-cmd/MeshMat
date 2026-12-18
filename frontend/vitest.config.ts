import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "lib/engine/**/*.test.ts",
      "lib/home/**/*.test.ts",
      "lib/graph/**/*.test.ts",
      "lib/simulate/**/*.test.ts",
      "lib/avatars/**/*.test.ts",
      "lib/locales-batch1.test.ts",
      "lib/languages.test.ts",
      "lib/faq/**/*.test.ts",
      "lib/squad/**/*.test.ts",
      "lib/hardening.test.ts",
      "lib/lineup-card-export.test.ts",
      "lib/availability.test.ts",
      "lib/know-your-team.test.ts",
      "components/**/*.test.ts*",
    ],
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
