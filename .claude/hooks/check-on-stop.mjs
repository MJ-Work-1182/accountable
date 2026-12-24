// Claude Code Stop hook: when Claude finishes a turn, run `npm run check:quick`. If it fails, the
// stop is blocked once and the failures go back to Claude to fix. When Claude stops again straight
// after (stop_hook_active), it's let through whatever happens, so this can't loop; if the check
// still fails then, the owner is told instead.
//
// A turn that changed nothing since the last pass (a question answered, say) skips the check.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const LAST_PASS = join(ROOT, "node_modules", ".cache", "accountable", "check-quick-passed.txt");
const MAX_SECTION = 4000;

function git(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  return result.stdout;
}

/** Identifies the code as it stands: the commit, every uncommitted change and every new file. */
function fingerprint() {
  const hash = createHash("sha256");
  hash.update(git(["rev-parse", "HEAD"]));
  hash.update(git(["diff", "HEAD", "--binary"]));
  for (const path of git(["ls-files", "--others", "--exclude-standard", "-z"]).split("\0").filter(Boolean)) {
    hash.update(path);
    if (existsSync(join(ROOT, path))) hash.update(readFileSync(join(ROOT, path)));
  }
  return hash.digest("hex");
}

function runCheck() {
  const result = spawnSync("npm run check:quick 2>&1", {
    cwd: ROOT,
    shell: true,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (result.error) return { passed: false, output: `Couldn't run npm run check:quick: ${result.error.message}` };
  // Colours mean nothing to Claude, so strip them.
  const output = (result.stdout ?? "").replace(/\x1b\[[0-9;]*m/g, "");
  return { passed: result.status === 0, output };
}

/** The summary and the output of each failed step, each cut to its end, where the errors are. */
function failures(output) {
  const failed = [...output.matchAll(/^ {2}FAIL {2}(.+) \(\d+s\)$/gm)].map((match) => match[1]);
  if (failed.length === 0) return { failed: ["npm run check:quick"], details: output.slice(-MAX_SECTION) };
  const sections = output.split(/^=== (.+) ===$/m);
  const details = failed.map((title) => {
    const index = sections.indexOf(title);
    const text = index >= 0 ? sections[index + 1].trim() : "(no output)";
    return `=== ${title} ===\n${text.length > MAX_SECTION ? `…\n${text.slice(-MAX_SECTION)}` : text}`;
  });
  return { failed, details: details.join("\n\n") };
}

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const alreadyBlocked = input.stop_hook_active === true;

const before = fingerprint();
if (existsSync(LAST_PASS) && readFileSync(LAST_PASS, "utf8") === before) process.exit(0);

const { passed, output } = runCheck();
if (passed) {
  mkdirSync(dirname(LAST_PASS), { recursive: true });
  writeFileSync(LAST_PASS, before);
  process.exit(0);
}

const { failed, details } = failures(output);
const reply = alreadyBlocked
  ? {
      systemMessage:
        `npm run check:quick still fails after one round of fixes (${failed.join(", ")}). ` +
        "Claude was let stop so the hook can't loop. Run it to see the details.",
    }
  : {
      decision: "block",
      reason:
        `npm run check:quick failed: ${failed.join(", ")}. Fix what it found, without weakening any rule ` +
        `or test, then finish.\n\n${details}`,
    };
console.log(JSON.stringify(reply));
