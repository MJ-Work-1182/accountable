import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, open, test } from "./fixtures";

// Q1: at 1,000 contacts, 500 deals and 5,000 activities the app stays quick. Runs last and alone.

const ROOT = join(import.meta.dirname, "..");

test.beforeAll(async ({ servers }) => {
  const run = spawnSync("uv", ["run", "--no-sync", "python", "e2e/fill_stress.py", servers.db], { cwd: ROOT, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`Couldn't fill the stress database: ${run.stderr}`);
});

test.afterAll(async ({ servers }) => {
  servers.reseed();
});

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test("the dashboard's data arrives in under 300ms", async ({ request, servers }) => {
  await request.get(`${servers.apiUrl}/api/dashboard`); // warm up
  const times: number[] = [];
  for (let i = 0; i < 7; i++) {
    const start = performance.now();
    const reply = await request.get(`${servers.apiUrl}/api/dashboard`);
    expect(reply.ok()).toBe(true);
    times.push(performance.now() - start);
  }
  console.log(`dashboard data: median ${median(times).toFixed(0)}ms`);
  expect(median(times)).toBeLessThan(300);
});

test("a table opens in under a second", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("region", { name: "Headline figures" })).toBeVisible();
  for (const [section, count] of [
    ["Contacts", "1–50 of 1000 contacts"],
    ["Deals", "1–50 of 500 deals"],
  ]) {
    const start = Date.now();
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: section }).click();
    await expect(page.getByText(count)).toBeVisible();
    const took = Date.now() - start;
    console.log(`${section} table: ${took}ms`);
    expect(took).toBeLessThan(1000);
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByRole("region", { name: "Headline figures" })).toBeVisible();
  }
});

test("a search keystroke updates within 100ms", async ({ page }) => {
  await open(page, "/contacts");
  await expect(page.getByText("1–50 of 1000 contacts")).toBeVisible();
  const box = page.getByRole("searchbox", { name: "Search contacts" });
  const times: number[] = [];
  for (const text of ["m", "mu", "mul", "mull", "muller"]) {
    const took = await box.evaluate(async (input: HTMLInputElement, value) => {
      // Done once the search is in the address (the same render that filters the rows) and painted.
      const changed = new Promise<void>((resolve) => {
        const check = () => (new URLSearchParams(location.search).get("q") === value ? resolve() : requestAnimationFrame(check));
        check();
      });
      const start = performance.now();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await Promise.race([changed, new Promise((r) => setTimeout(r, 1000))]);
      await new Promise(requestAnimationFrame);
      return performance.now() - start;
    }, text);
    times.push(took);
  }
  console.log(`search keystrokes: ${times.map((t) => t.toFixed(0)).join(", ")}ms`);
  expect(Math.max(...times)).toBeLessThan(100);
  await expect(page.locator("tbody tr").first()).toContainText(/Müller/);
});

test("dragging a card stays smooth with 500 deals", async ({ page }) => {
  await open(page, "/pipeline");
  await expect(page.locator("[data-deal-id]")).toHaveCount(500);
  const card = page.getByRole("region", { name: "New", exact: true }).locator("[data-deal-id]").first();
  const target = page.getByRole("region", { name: "Proposal", exact: true }).locator("[data-deal-id]").first();
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  const proposalBefore = await page.getByRole("region", { name: "Proposal", exact: true }).locator("[data-deal-id]").count();

  await page.evaluate(() => {
    const frames: number[] = [];
    (window as unknown as { __frames: number[] }).__frames = frames;
    let last = performance.now();
    const tick = (now: number) => {
      frames.push(now - last);
      last = now;
      if (frames.length < 2000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 40 });
  await page.mouse.up();
  await expect(page.getByRole("region", { name: "Proposal", exact: true }).locator("[data-deal-id]")).toHaveCount(proposalBefore + 1);

  const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames.slice(1));
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  console.log(`drag frames: ${frames.length}, 95th percentile ${p95.toFixed(0)}ms, longest ${sorted[sorted.length - 1].toFixed(0)}ms`);
  // GitHub's runners draw without a graphics card at about half the speed of a real computer, so
  // their frame times measure the runner more than the app. There, only a freeze fails the test.
  const onCI = Boolean(process.env.CI);
  if (!onCI) expect(p95).toBeLessThan(50);
  // One longer frame is allowed where the card crosses into another column; anything near a second is a freeze.
  expect(sorted[sorted.length - 1]).toBeLessThan(onCI ? 500 : 300);
});
