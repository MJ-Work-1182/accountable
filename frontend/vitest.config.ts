import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // A stray .only, or no tests found, fails the run rather than quietly skipping tests.
    allowOnly: false,
    passWithNoTests: false,
    css: { modules: { classNameStrategy: "non-scoped" } },
  },
});
