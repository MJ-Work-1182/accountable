// npm run seed: reset to the sample data, after showing what will be lost and asking for "yes".
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { ROOT, setup } from "./setup.mjs";

setup({ quiet: true });

const cli = (...args) =>
  spawnSync("uv", ["run", "--no-sync", "python", "-m", "accountable.cli", ...args], { cwd: ROOT, encoding: "utf8" });

// `npm run seed --yes` hands --yes to npm, which passes it on as npm_config_yes.
const confirmed = process.argv.includes("--yes") || process.env.npm_config_yes === "true";

const countsRun = cli("counts");
if (countsRun.status !== 0) {
  console.error(`\nCouldn't read the current data.\n${countsRun.stderr}`);
  process.exit(1);
}
const counts = JSON.parse(countsRun.stdout);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const total = counts.organizations + counts.contacts + counts.deals + counts.activities;

if (!confirmed) {
  if (total > 0) {
    console.log("\nThis replaces everything in Accountable with the sample data. These will be lost:\n");
    console.log(`  ${plural(counts.organizations, "organization", "organizations")}`);
    console.log(`  ${plural(counts.contacts, "contact", "contacts")}`);
    console.log(`  ${plural(counts.deals, "deal", "deals")}`);
    console.log(`  ${plural(counts.activities, "activity", "activities")}`);
    console.log("\nThis can't be undone. To keep a copy, first copy data/accountable.db somewhere safe.\n");
  } else {
    console.log("\nThis fills Accountable with the sample data.\n");
  }

  if (!process.stdin.isTTY) {
    console.error("Nothing was changed, because there's no one here to type yes. Run it with --yes to skip the question.\n");
    process.exit(1);
  }
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await prompt.question('Type "yes" to go ahead: ')).trim().toLowerCase();
  prompt.close();
  if (answer !== "yes") {
    console.log("\nNothing was changed.\n");
    process.exit(0);
  }
}

const seedRun = cli("seed", "--yes");
if (seedRun.status !== 0) {
  console.error(`\nThe reset didn't happen, and your data is as it was.\n${seedRun.stderr}`);
  process.exit(1);
}
console.log("\nDone. Accountable now holds the sample data. If it's open in your browser, refresh the page.\n");
