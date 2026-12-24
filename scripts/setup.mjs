// Checks Node and uv, and installs what's missing. Node built-ins only, because
// this runs before `npm install` on a fresh copy.
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit", ...options });
  if (result.error) fail(`Couldn't run ${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${command} ${args.join(" ")} failed.`);
}

function npmCommand() {
  // Under `npm run`, npm tells us where it lives, so we don't need a shell.
  const npmCli = process.env.npm_execpath;
  if (npmCli && npmCli.endsWith(".js")) return { command: process.execPath, prefix: [npmCli], shell: false };
  return { command: "npm", prefix: [], shell: true };
}

function needsNpmInstall() {
  const marker = join(ROOT, "node_modules", ".package-lock.json");
  const lock = join(ROOT, "package-lock.json");
  if (!existsSync(marker)) return true;
  return existsSync(lock) && statSync(marker).mtimeMs < statSync(lock).mtimeMs;
}

// The pre-commit hook in lefthook.yml. lefthook's own install script normally sets it up, but npm
// can be told to skip install scripts. Not in a git checkout (a downloaded zip), or in CI, where no
// one commits, there's nothing to do.
function installGitHooks() {
  const hooks = join(ROOT, ".git", "hooks");
  if (process.env.CI || !existsSync(hooks) || existsSync(join(hooks, "pre-commit"))) return;
  run(process.execPath, [join(ROOT, "node_modules", "lefthook", "bin", "index.js"), "install"]);
}

export function setup({ quiet = false } = {}) {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 24) {
    fail(
      `Accountable needs Node.js 24 or later, and this computer has ${process.versions.node}.\n` +
        "Get the current LTS version from https://nodejs.org, then try again.",
    );
  }

  const uv = spawnSync("uv", ["--version"], { stdio: "ignore" });
  if (uv.error || uv.status !== 0) {
    fail(
      "Accountable needs uv, which runs its Python backend, and it isn't installed.\n" +
        "Install it by following https://docs.astral.sh/uv/getting-started/installation/, then try again.",
    );
  }

  if (needsNpmInstall()) {
    if (!quiet) console.log("Installing the frontend's packages. This takes a minute the first time.");
    const npm = npmCommand();
    run(npm.command, [...npm.prefix, "install", "--no-audit", "--no-fund"], { shell: npm.shell });
  }

  run("uv", ["sync", "--frozen", "--quiet"]);
  installGitHooks();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  setup();
}
