// npm test: the type checks, then every unit and end-to-end test, with unit test coverage of at
// least 80%. It exits non-zero if any step fails.
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { ROOT, setup } from "./setup.mjs";
import { bin, node, runSteps, step } from "./steps.mjs";

const tsc = bin("typescript", "bin", "tsc");

export function testSteps({ endToEnd = true } = {}) {
  const steps = [
    step("Type check (frontend)", node, [tsc, "-p", "frontend/tsconfig.json"]),
    step("Type check (end-to-end tests)", node, [tsc, "-p", "e2e/tsconfig.json"]),
    step("Type check (backend, ty)", "uv", ["run", "--no-sync", "ty", "check", "backend", "e2e"]),
    // The 80% minimum is set in pyproject.toml and frontend/vitest.config.ts.
    step("Backend unit tests (pytest)", "uv", ["run", "--no-sync", "pytest", "-q", "--cov", "--cov-report=term"]),
    step("Frontend unit tests (Vitest)", node, [bin("vitest", "vitest.mjs"), "run", "--coverage"], join(ROOT, "frontend")),
  ];
  // Every Playwright project: the app tests, then the stress run on its own.
  if (endToEnd) steps.push(step("End-to-end tests (Playwright)", node, [bin("@playwright", "test", "cli.js"), "test"]));
  return steps;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  setup();
  runSteps(testSteps(), "All tests passed.");
}
