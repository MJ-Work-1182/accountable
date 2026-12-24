// The secrets scan: gitleaks over every commit in the history, then over the files in the working
// copy that git would commit. The git-ignored .env (and anything else git ignores) is skipped,
// because it's where secrets are meant to live. With --staged, it scans only the staged changes,
// for the pre-commit hook.
//
// gitleaks is a single program, not an npm or Python package, so the pinned version is downloaded
// once into node_modules/.cache and checked against its published SHA-256 before it's used.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./setup.mjs";

const VERSION = "8.30.1";
const SHA256 = {
  darwin_arm64: "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
  darwin_x64: "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
  linux_arm64: "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
  linux_x64: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
  windows_arm64: "b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f",
  windows_x64: "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e",
};

const isWindows = process.platform === "win32";
const installDir = join(ROOT, "node_modules", ".cache", "gitleaks", VERSION);
const executable = join(installDir, isWindows ? "gitleaks.exe" : "gitleaks");

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function platformName() {
  const os = { win32: "windows", darwin: "darwin", linux: "linux" }[process.platform];
  const cpu = { x64: "x64", arm64: "arm64" }[process.arch];
  const name = `${os}_${cpu}`;
  if (!SHA256[name]) fail(`gitleaks has no download for ${process.platform} on ${process.arch}.`);
  return name;
}

async function download(url) {
  const response = await fetch(url).catch((error) => {
    fail(`Couldn't download gitleaks from ${url}: ${error.message}. The first secrets scan needs the internet.`);
  });
  if (!response.ok) fail(`Couldn't download gitleaks from ${url}: the server answered ${response.status}.`);
  return Buffer.from(await response.arrayBuffer());
}

async function install() {
  const name = platformName();
  const archiveName = `gitleaks_${VERSION}_${name}.${isWindows ? "zip" : "tar.gz"}`;
  console.log(`Downloading gitleaks ${VERSION}. This happens once.`);
  const archive = await download(`https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${archiveName}`);

  const actual = createHash("sha256").update(archive).digest("hex");
  if (actual !== SHA256[name]) fail(`The gitleaks download doesn't match its published checksum, so it wasn't used.`);

  rmSync(installDir, { recursive: true, force: true });
  mkdirSync(installDir, { recursive: true });
  const archivePath = join(installDir, archiveName);
  writeFileSync(archivePath, archive);
  // Windows' own tar reads zip files; Git Bash's tar, which may come first on the PATH, doesn't.
  const tar = isWindows ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  const result = spawnSync(tar, ["-xf", archivePath, "-C", installDir], { stdio: "inherit" });
  rmSync(archivePath);
  if (result.error || result.status !== 0 || !existsSync(executable)) fail("Couldn't unpack the gitleaks download.");
}

function scan(title, args) {
  console.log(`${title}:`);
  const result = spawnSync(executable, [...args, "--redact", "--verbose", "--no-banner", "--exit-code", "1"], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (result.error) fail(`Couldn't run gitleaks: ${result.error.message}`);
  return result.status === 0;
}

// What git ignores, as gitleaks path patterns: whole folders where git can say so (.venv/,
// node_modules/), otherwise single files (.env).
function ignoredPathPatterns() {
  const result = spawnSync("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) fail(`Couldn't list the files git ignores: ${result.stderr}`);
  const escape = (path) => path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return result.stdout
    .split("\0")
    .filter(Boolean)
    .map((path) => (path.endsWith("/") ? `^${escape(path)}` : `^${escape(path)}$`));
}

// gitleaks' own rules, plus an allowlist of everything git ignores. Written fresh each run,
// because what's ignored changes as files come and go.
function writeWorkingCopyConfig() {
  const toml = (pattern) => `'''${pattern}'''`;
  const config = [
    "[extend]",
    "useDefault = true",
    "",
    "[[allowlists]]",
    'description = "Files git ignores, such as .env, are never committed"',
    `paths = [${ignoredPathPatterns().map(toml).join(", ")}]`,
    "",
  ].join("\n");
  const path = join(tmpdir(), `accountable-gitleaks-${process.pid}.toml`);
  writeFileSync(path, config);
  return path;
}

function scanEverything() {
  const historyClean = scan("Every commit", ["git", "--log-opts=--all", "."]);
  const config = writeWorkingCopyConfig();
  const workingCopyClean = scan("\nThe working copy, without the files git ignores", ["dir", ".", "--config", config]);
  rmSync(config);
  return historyClean && workingCopyClean;
}

if (!existsSync(executable)) await install();

// --staged, for the pre-commit hook: only what's about to be committed.
const clean = process.argv.includes("--staged")
  ? scan("The staged changes", ["git", "--pre-commit", "--staged", "."])
  : scanEverything();

if (!clean) fail("gitleaks found what looks like a secret. See above for where.");
console.log("\nNo secrets found.");
