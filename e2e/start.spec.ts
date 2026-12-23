import { expect, open, test } from "./fixtures";

// Criterion 1: it opens on the dashboard with sample data on every screen,
// the rail reaches all five sections, and each address survives refresh, back and forward.

test.beforeAll(async ({ servers }) => {
  servers.reseed();
});

test("the app opens on the dashboard", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page).toHaveTitle("Accountable");
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  // Sample data from the first start.
  await expect(page.getByRole("region", { name: "Headline figures" })).toContainText(/Revenue won, last 12 months\$[\d,]{7,}/);
  await expect(page.getByTestId("summary")).toContainText("7 follow-ups overdue");
  // The pane shows the first 4 overdue, and the other 3 behind "Show 3 more".
  await expect(page.getByRole("list", { name: "Overdue" }).getByRole("listitem")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Show 3 more overdue" })).toBeVisible();
});

test("the rail reaches all five sections, each with sample data", async ({ page }) => {
  await open(page, "/");
  const nav = page.getByRole("navigation", { name: "Sections" });

  await nav.getByRole("link", { name: "Pipeline" }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByRole("heading", { name: "Pipeline", level: 1 })).toBeVisible();
  await expect(page.locator("li[data-deal-id]")).toHaveCount(60);

  await nav.getByRole("link", { name: "Deals" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByText("1–50 of 60 deals")).toBeVisible();

  await nav.getByRole("link", { name: "Contacts" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByText("1–50 of 50 contacts")).toBeVisible();

  await nav.getByRole("link", { name: "Organizations" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByText("1–16 of 16 organizations")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Northwind Traders", exact: true })).toBeVisible();

  await nav.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();

  // The mark at the top also goes home.
  await nav.getByRole("link", { name: "Deals" }).click();
  await page.getByRole("link", { name: "Accountable" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("each address works after a refresh, back and forward", async ({ page }) => {
  await open(page, "/contacts?status=customer&q=northwind");
  await expect(page.getByRole("searchbox", { name: "Search contacts" })).toHaveValue("northwind");
  await expect(page.getByRole("button", { name: /^Customer/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("cell", { name: "Maria Lopez", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Maria Lopez", level: 1 })).toBeVisible();
  const contactUrl = page.url();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Maria Lopez", level: 1 })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/contacts\?status=customer&q=northwind$/);
  await expect(page.getByRole("searchbox", { name: "Search contacts" })).toHaveValue("northwind");
  await expect(page.getByRole("cell", { name: "Maria Lopez", exact: true })).toBeVisible();

  await page.goForward();
  await expect(page).toHaveURL(contactUrl);
  await expect(page.getByRole("heading", { name: "Maria Lopez", level: 1 })).toBeVisible();

  for (const [path, heading] of [
    ["/pipeline", "Pipeline"],
    ["/deals?sort=-value&page=2", "Deals"],
    ["/organizations", "Organizations"],
  ]) {
    await open(page, path);
    await page.reload();
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
  }
});

test("a sorted, paged table keeps its place after a refresh", async ({ page }) => {
  await open(page, "/deals?sort=-value&page=2");
  await expect(page.getByText("51–60 of 60 deals")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
  await page.reload();
  await expect(page.getByText("51–60 of 60 deals")).toBeVisible();
});

test("an address that doesn't exist says so", async ({ page }) => {
  await open(page, "/nowhere");
  await expect(page.getByRole("heading", { name: "This page doesn't exist." })).toBeVisible();
  await page.getByRole("link", { name: "Go to the Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
});
