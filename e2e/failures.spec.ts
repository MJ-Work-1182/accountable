import type { Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// What the app does when things go wrong (N4 to N6, F10, F11, D1, P4).
// Each test causes failed requests on purpose, and Chrome logs each one.
test.use({ allowConsole: [/Failed to load resource/] });

test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

const serverError = { status: 500, contentType: "application/json", body: JSON.stringify({ detail: "Something went wrong." }) };

/** Makes matching requests fail with a server error, for one HTTP method. */
async function failing(page: Page, pattern: string, method = "GET") {
  await page.route(pattern, (route) => (route.request().method() === method ? route.fulfill(serverError) : route.fallback()));
}

test("missing records and bad addresses say so, with the rail still there (N4)", async ({ page }) => {
  for (const [path, heading, back] of [
    ["/contacts/999999", "This contact no longer exists.", "Back to contacts"],
    ["/organizations/0", "This organization no longer exists.", "Back to organizations"],
    ["/deals/12abc", "This deal no longer exists.", "Back to deals"],
  ]) {
    await open(page, path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: back })).toBeVisible();
  }
  await open(page, "/pipeline/extra/bits");
  await expect(page.getByRole("heading", { name: "This page doesn't exist." })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
});

test("a stopped backend shows the banner, and it clears when the backend is back (N5)", async ({ page, servers }) => {
  await open(page, "/deals");
  await expect(page.getByText("1–50 of 60 deals")).toBeVisible();
  await servers.stopBackend();
  try {
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contacts" }).click();
    await expect(page.getByText("Can't reach Accountable. Check that it's still running.")).toBeVisible();
    // Never a blank screen.
    await expect(page.getByRole("heading", { name: "Contacts", level: 1 })).toBeVisible();
  } finally {
    await servers.startBackend();
  }
  await expect(page.getByText("Can't reach Accountable. Check that it's still running.")).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText("1–50 of 50 contacts")).toBeVisible({ timeout: 15_000 });
});

test("a failed read says so and offers Try again, without zeros (N6)", async ({ page }) => {
  await failing(page, "**/api/deals");
  await open(page, "/deals");
  await expect(page.getByText("Couldn't load the deals. Try again.")).toBeVisible();
  await expect(page.getByText(/No deals yet/)).toHaveCount(0);
  await expect(page.getByText(/of 0 deals/)).toHaveCount(0);

  await page.unroute("**/api/deals");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("1–50 of 60 deals")).toBeVisible();
  await expect(page.getByText("Couldn't load the deals. Try again.")).toHaveCount(0);

  await failing(page, "**/api/dashboard");
  await open(page, "/");
  await expect(page.getByText("Couldn't load the dashboard. Try again.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Headline figures" })).toHaveCount(0);
});

test("a failed save keeps the form open with what was typed (F10)", async ({ page }) => {
  await open(page, "/organizations");
  await failing(page, "**/api/organizations", "POST");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Name", { exact: true }).fill("Will Not Save Ltd");
  await dialog.getByRole("button", { name: "Save organization" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Couldn't save the organization. Try again.");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("Will Not Save Ltd");

  await page.unroute("**/api/organizations");
  await dialog.getByRole("button", { name: "Save organization" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("1–17 of 17 organizations")).toBeVisible();
});

test("a form that can't load its lists says so (F11)", async ({ page }) => {
  await open(page, "/deals");
  await failing(page, "**/api/organizations");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByText("Couldn't load what this form needs. Try again.")).toBeVisible();
  await expect(dialog.getByLabel("Organization", { exact: true })).toHaveCount(0);

  await page.unroute("**/api/organizations");
  await dialog.getByRole("button", { name: "Try again" }).click();
  await expect(dialog.getByLabel("Organization", { exact: true })).toBeVisible();
});

test("a delete preview that can't load won't delete (D1)", async ({ page }) => {
  await open(page, "/deals");
  await failing(page, "**/delete-preview");
  await page.getByRole("button", { name: /^Delete / }).first().click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Couldn't check what deleting this deal would affect, so it can't be deleted right now.");
  await expect(dialog.getByRole("button", { name: "Delete deal" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("1–50 of 60 deals")).toBeVisible();
});

test("a failed move puts the card back and says so (P4)", async ({ page }) => {
  await open(page, "/pipeline");
  await failing(page, "**/api/deals/*/move", "POST");
  const card = page.getByRole("region", { name: "New", exact: true }).locator("li[data-deal-id]").first();
  const name = (await card.locator("div").first().locator("span").first().textContent())!;
  const newValue = await page.getByTestId("new-value").textContent();

  await card.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");

  await expect(page.getByText(`Couldn't move ${name}, so it's back where it was.`)).toBeVisible();
  await expect(page.getByRole("region", { name: "New", exact: true }).locator("li[data-deal-id]").first()).toContainText(name);
  await expect(page.getByRole("region", { name: "Qualified", exact: true })).not.toContainText(name);
  await expect(page.getByTestId("new-value")).toHaveText(newValue!);
});
