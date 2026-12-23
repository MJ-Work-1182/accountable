// npm test: type check, pytest, Vitest and Playwright, in that order, stopping at the first failure.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT, setup } from "./setup.mjs";

setup();

const node = process.execPath;
const bin = (...parts) => join(ROOT, "node_modules", ...parts);

const steps = [
  ["Type check (frontend)", node, [bin("typescript", "bin", "tsc"), "-p", "frontend/tsconfig.json"]],
  ["Type check (end-to-end tests)", node, [bin("typescript", "bin", "tsc"), "-p", "e2e/tsconfig.json"]],
  ["Backend tests (pytest)", "uv", ["run", "--no-sync", "pytest", "-q"]],
  ["Frontend tests (Vitest)", node, [bin("vitest", "vitest.mjs"), "run"], join(ROOT, "frontend")],
  ["End-to-end tests (Playwright)", node, [bin("@playwright", "test", "cli.js"), "test"]],
];

for (const [title, command, args, cwd = ROOT] of steps) {
  console.log(`\n=== ${title} ===\n`);
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.error || result.status !== 0) {
    console.error(`\n${title} failed.\n`);
    process.exit(result.status || 1);
  }
}

console.log("\nAll tests passed.\n");
