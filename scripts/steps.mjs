// Runs a list of steps one after another. Every step runs even if an earlier one fails, so one
// run shows everything that's broken; then it prints a summary and exits non-zero if any failed.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "./setup.mjs";

export const node = process.execPath;
export const bin = (...parts) => join(ROOT, "node_modules", ...parts);

export function step(title, command, args, cwd = ROOT) {
  return { title, command, args, cwd };
}

export function runSteps(steps, successMessage) {
  const results = steps.map(runStep);

  console.log("\n=== Summary ===\n");
  for (const { title, passed, seconds } of results) console.log(`  ${passed ? "PASS" : "FAIL"}  ${title} (${seconds}s)`);

  const failed = results.filter((r) => !r.passed);
  if (failed.length > 0) {
    console.error(`\n${failed.length} of ${results.length} steps failed.\n`);
    process.exit(1);
  }
  console.log(`\n${successMessage}\n`);
}

function runStep({ title, command, args, cwd }) {
  console.log(`\n=== ${title} ===\n`);
  const started = Date.now();
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.error) console.error(`Couldn't run it: ${result.error.message}`);
  const passed = !result.error && result.status === 0;
  return { title, passed, seconds: Math.round((Date.now() - started) / 1000) };
}
