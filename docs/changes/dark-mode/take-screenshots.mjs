// Saves the dashboard and the pipeline at 1440×900 in light or dark mode, for the
// before and after comparison in plan.md. It starts its own backend and Vite on a
// temporary database, as the end-to-end tests do, so it never touches data/accountable.db.
//
//   node docs/changes/dark-mode/take-screenshots.mjs <light|dark> <name>
//
// saves <name>-dashboard.png and <name>-pipeline.png next to this script.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { ROOT } from "../../../scripts/setup.mjs";
import { portIsFree, startServers } from "../../../scripts/servers.mjs";

const HERE = import.meta.dirname;
const API_PORT = 8890;
const WEB_PORT = 5290;
const VIEWPORT = { width: 1440, height: 900 };

function readArgs() {
  const [mode, name] = process.argv.slice(2);
  if (!["light", "dark"].includes(mode) || !name) {
    console.error("Usage: node docs/changes/dark-mode/take-screenshots.mjs <light|dark> <name>");
    process.exit(2);
  }
  return { mode, name };
}

async function checkPorts() {
  for (const port of [API_PORT, WEB_PORT]) {
    if (!(await portIsFree(port))) throw new Error(`Port ${port} is in use. Stop whatever is using it and try again.`);
  }
}

/** Waits for the fonts and for every chart to be drawn, so two runs give the same picture. */
async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  // Parked in the gap around the floating rail, where nothing reacts to hover.
  await page.mouse.move(2, 2);
  await page.waitForTimeout(500);
}

async function shoot(page, url, path, ready) {
  await page.goto(url);
  await ready.waitFor();
  await settle(page);
  await page.screenshot({ path, animations: "disabled", caret: "hide" });
  console.log(`Saved ${path}`);
}

async function takeScreenshots({ mode, name }, url) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, locale: "en-US", reducedMotion: "reduce" });
    // Set before any page script runs, as a visitor who pressed Dark mode last time would have it.
    await context.addInitScript((theme) => localStorage.setItem("accountable.theme", theme), mode);
    const page = await context.newPage();
    await shoot(
      page,
      `${url}/`,
      join(HERE, `${name}-dashboard.png`),
      page.locator(".recharts-surface").first(),
    );
    await shoot(
      page,
      `${url}/pipeline`,
      join(HERE, `${name}-pipeline.png`),
      page.getByRole("list", { name: "New deals" }).getByRole("listitem").first(),
    );
  } finally {
    await browser.close();
  }
}

const args = readArgs();
await checkPorts();
const dir = mkdtempSync(join(tmpdir(), "accountable-screenshots-"));
const viteCache = join(ROOT, "node_modules", ".vite-screenshots");
const servers = await startServers({ apiPort: API_PORT, webPort: WEB_PORT, db: join(dir, "accountable.db"), viteCache });
try {
  await takeScreenshots(args, `http://127.0.0.1:${WEB_PORT}`);
} finally {
  servers.stop();
  rmSync(dir, { recursive: true, force: true });
}
