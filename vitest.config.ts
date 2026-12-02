
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globals: false,
    clearMocks: true,
    restoreMocks: true,

    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "./coverage",

      exclude: [
        "generated/**",
        "prisma/**",
        "tests/**",
        "src/server.ts",
        "src/app.ts",
      ],
    },
  },
});
