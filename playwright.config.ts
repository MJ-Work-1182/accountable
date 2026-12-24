import { defineConfig } from "@playwright/test";

// Each worker starts its own backend, Vite and database (see e2e/fixtures.ts), so
// there's no webServer here and nothing can attach to a running copy of the app.
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  timeout: 45_000,
  expect: { timeout: 7_000 },
  workers: 4,
  fullyParallel: false,
  forbidOnly: true,
  // The HTML report (playwright-report/, git-ignored) is what CI uploads when a run fails.
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "app", testIgnore: /stress\.spec\.ts/ },
    // Runs last and alone, so its timings aren't skewed by other workers.
    { name: "stress", testMatch: /stress\.spec\.ts/, dependencies: ["app"], workers: 1, timeout: 300_000 },
  ],
});
