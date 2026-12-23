// npm test: the type checks, then every unit and end-to-end test. Every step runs even if an
// earlier one fails, so one run shows everything that's broken; it exits non-zero if any failed.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT, setup } from "./setup.mjs";

setup();

const node = process.execPath;
const bin = (...parts) => join(ROOT, "node_modules", ...parts);

const steps = [
  ["Type check (frontend)", node, [bin("typescript", "bin", "tsc"), "-p", "frontend/tsconfig.json"]],
  ["Type check (end-to-end tests)", node, [bin("typescript", "bin", "tsc"), "-p", "e2e/tsconfig.json"]],
  ["Backend unit tests (pytest)", "uv", ["run", "--no-sync", "pytest", "-q"]],
  ["Frontend unit tests (Vitest)", node, [bin("vitest", "vitest.mjs"), "run"], join(ROOT, "frontend")],
  // Every Playwright project: the app tests, then the stress run on its own.
  ["End-to-end tests (Playwright)", node, [bin("@playwright", "test", "cli.js"), "test"]],
];

const results = [];
for (const [title, command, args, cwd = ROOT] of steps) {
  console.log(`\n=== ${title} ===\n`);
  const started = Date.now();
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  const passed = !result.error && result.status === 0;
  if (result.error) console.error(`Couldn't run it: ${result.error.message}`);
  results.push({ title, passed, seconds: Math.round((Date.now() - started) / 1000) });
}

console.log("\n=== Summary ===\n");
for (const { title, passed, seconds } of results) console.log(`  ${passed ? "PASS" : "FAIL"}  ${title} (${seconds}s)`);

const failed = results.filter((r) => !r.passed);
if (failed.length > 0) {
  console.error(`\n${failed.length} of ${results.length} steps failed.\n`);
  process.exit(1);
}
console.log("\nAll tests passed.\n");
