import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, open, test } from "./fixtures";

// Criterion 2: changes are kept, and the sample data can be brought back while the app runs (C3 to C5).

const ROOT = join(import.meta.dirname, "..");

test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

async function addOrganization(page: import("@playwright/test").Page, name: string) {
  await open(page, "/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByRole("button", { name: "Save organization" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("1–17 of 17 organizations")).toBeVisible();
}

test("changes are kept after a refresh and after a backend restart", async ({ page, servers }) => {
  await addOrganization(page, "Kept Through Restarts");
  await page.reload();
  await expect(page.getByRole("cell", { name: "Kept Through Restarts", exact: true })).toBeVisible();

  // Leave the app while the backend is down, so the outage itself doesn't log errors.
  await page.goto("about:blank");
  await servers.stopBackend();
  await servers.startBackend();

  await open(page, "/organizations");
  await expect(page.getByRole("cell", { name: "Kept Through Restarts", exact: true })).toBeVisible();
  await expect(page.getByText("1–17 of 17 organizations")).toBeVisible();
});

test("npm run seed --yes brings back the sample data while the app runs", async ({ page, servers }) => {
  await addOrganization(page, "Gone After Reset");

  const run = spawnSync("npm run seed --yes", {
    cwd: ROOT,
    shell: true,
    encoding: "utf8",
    env: { ...process.env, ACCOUNTABLE_DB: servers.db },
  });
  expect(run.status, run.stderr).toBe(0);
  expect(run.stdout).toContain("sample data");

  // The page is still open; coming back to the window fetches again.
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.reload();
  await expect(page.getByText("1–16 of 16 organizations")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Gone After Reset", exact: true })).toHaveCount(0);
  await open(page, "/deals");
  await expect(page.getByText("1–50 of 60 deals")).toBeVisible();
});
