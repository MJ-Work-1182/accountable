// npm run check: formatting, linting, complexity, a secrets scan, then everything npm test runs.
// npm run check:quick (--quick) does the same without the end-to-end tests.
import { join } from "node:path";
import { ROOT, setup } from "./setup.mjs";
import { bin, node, runSteps, step } from "./steps.mjs";
import { testSteps } from "./test.mjs";

const quick = process.argv.includes("--quick");
const frontend = join(ROOT, "frontend");
const pythonCode = ["backend", "e2e"];

// ESLint and ruff also enforce the maximum complexity of 15 per function.
const staticSteps = [
  step("Formatting (frontend, Prettier)", node, [bin("prettier", "bin", "prettier.cjs"), "--check", "."], frontend),
  step("Lint (frontend, ESLint)", node, [bin("eslint", "bin", "eslint.js"), ".", "--max-warnings", "0"], frontend),
  step("Formatting (backend, ruff format)", "uv", ["run", "--no-sync", "ruff", "format", "--check", ...pythonCode]),
  step("Lint (backend, ruff check)", "uv", ["run", "--no-sync", "ruff", "check", ...pythonCode]),
  step("Secrets scan (gitleaks)", node, [join(ROOT, "scripts", "gitleaks.mjs")]),
];

setup();
runSteps([...staticSteps, ...testSteps({ endToEnd: !quick })], "All checks passed.");
