import type { Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// Criterion 6: the dashboard (H1 to H10, H7a).

test.beforeEach(async ({ servers, page }) => {
  servers.reseed();
  // Each test starts with the pane open, as on a first visit.
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("started")) {
      localStorage.clear();
      sessionStorage.setItem("started", "1");
    }
  });
});

type DashboardData = {
  summary: { overdue_follow_ups: number; late_deals: number };
  figures: {
    revenue_won: { value: number; this_month: number };
    deals_won: { count: number; this_month: number };
    open_pipeline: { value: number; count: number };
    expected: { value: number; share: number | null };
  };
  follow_ups: { overdue: unknown[]; upcoming: unknown[]; later: unknown[] };
};

const money = (dollars: number) => `$${Math.round(dollars).toLocaleString("en-US")}`;
const figures = (page: Page) => page.getByRole("region", { name: "Headline figures" });
const figure = (page: Page, label: string) => figures(page).getByRole("link").filter({ hasText: new RegExp(`^${label}`) });
const pane = (page: Page) => page.getByRole("complementary", { name: "Follow-ups and recent activity" });

async function data(page: Page): Promise<DashboardData> {
  const reply = await page.request.get("/api/dashboard");
  expect(reply.ok()).toBe(true);
  return reply.json();
}

function plainDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("the figures and the summary match the data", async ({ page }) => {
  await open(page, "/");
  const d = await data(page);
  await expect(figure(page, "Revenue won, last 12 months")).toContainText(money(d.figures.revenue_won.value));
  await expect(figure(page, "Revenue won, last 12 months")).toContainText(`This month ${money(d.figures.revenue_won.this_month)}`);
  await expect(figure(page, "Deals won, last 12 months")).toContainText(String(d.figures.deals_won.count));
  await expect(figure(page, "Open pipeline")).toContainText(money(d.figures.open_pipeline.value));
  await expect(figure(page, "Open pipeline")).toContainText(`${d.figures.open_pipeline.count} open deals`);
  await expect(figure(page, "Expected revenue")).toContainText(`${d.figures.expected.share}% of the open pipeline`);

  const { overdue_follow_ups: overdue, late_deals: late } = d.summary;
  expect(overdue).toBe(7);
  await expect(page.getByTestId("summary")).toHaveText(
    new RegExp(`^Good (morning|afternoon|evening)\\. ${overdue} follow-ups overdue and ${late} deals? running late\\.$`),
  );

  // The same open pipeline as the board works out.
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByTestId("open-pipeline")).toHaveText(money(d.figures.open_pipeline.value));
  await expect(page.getByTestId("expected-revenue")).toHaveText(money(d.figures.expected.value));
});

test("every headline figure links to where the detail lives", async ({ page }) => {
  for (const [label, url] of [
    ["Revenue won, last 12 months", /\/deals\?sort=-close_date$/],
    ["Deals won, last 12 months", /\/deals\?sort=-close_date$/],
    ["Open pipeline", /\/pipeline$/],
    ["Expected revenue", /\/pipeline$/],
  ] as const) {
    await open(page, "/");
    await figure(page, label).click();
    await expect(page).toHaveURL(url);
  }
  await open(page, "/");
  await page.getByRole("link", { name: /^Open the pipeline/ }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
});

test("every chart has a text summary", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("img", { name: /^Revenue won by month, .+: Jan \$[\d,]+/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Deals won and lost by month, .+: Jan \d+ won, \d+ lost/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Sales funnel for deals created in the last 12 months: New \$[\d,]+/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Open the pipeline\. New \$[\d,]+, Qualified/ })).toBeVisible();
});

test("winning a deal updates revenue, deals won, the charts and the funnel this month", async ({ page }) => {
  await open(page, "/");
  const before = await data(page);
  const revenueChart = page.getByRole("img", { name: /^Revenue won by month/ });
  const wonLost = page.getByRole("img", { name: /^Deals won and lost by month/ });
  const funnel = page.getByRole("img", { name: /^Sales funnel/ });
  const revenueBefore = await revenueChart.getAttribute("aria-label");
  const wonLostBefore = await wonLost.getAttribute("aria-label");
  const funnelBefore = await funnel.getAttribute("aria-label");

  await open(page, "/pipeline");
  const card = page.getByRole("region", { name: "Negotiation", exact: true }).locator("li[data-deal-id]").first();
  const value = Number((await card.locator("span").filter({ hasText: /^\$[\d,]+$/ }).first().textContent())!.replace(/[$,]/g, ""));
  await card.click();
  await page.getByRole("region", { name: "Details" }).getByLabel("Stage").selectOption("won");
  await expect(page.getByText(/^Marked as Won\./)).toBeVisible();

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(figure(page, "Deals won, last 12 months")).toContainText(String(before.figures.deals_won.count + 1));
  await expect(figure(page, "Revenue won, last 12 months")).toContainText(money(before.figures.revenue_won.value + value));
  await expect(figure(page, "Revenue won, last 12 months")).toContainText(`This month ${money(before.figures.revenue_won.this_month + value)}`);
  await expect(figure(page, "Deals won, last 12 months")).toContainText(`This month ${before.figures.deals_won.this_month + 1}`);
  await expect(revenueChart).not.toHaveAttribute("aria-label", revenueBefore!);
  await expect(revenueChart).toHaveAttribute("aria-label", new RegExp(`${money(before.figures.revenue_won.this_month + value).replace("$", "\\$")} so far`));
  await expect(wonLost).not.toHaveAttribute("aria-label", wonLostBefore!);
  await expect(funnel).not.toHaveAttribute("aria-label", funnelBefore!);
});

test("a new follow-up appears in the pane, and ticking it done there removes it at once", async ({ page }) => {
  await open(page, "/contacts?q=alex rivera");
  await page.getByRole("cell", { name: "Alex Rivera", exact: true }).click();
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByLabel("What happened?").fill("Send Alex the case study.");
  await form.getByLabel(/^Follow up/).fill(plainDate(-1));
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged.")).toBeVisible();

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  const overdue = pane(page).getByRole("list", { name: "Overdue" });
  // The group shows its first 4; the new one is the latest overdue, so open the rest.
  await pane(page).getByRole("button", { name: /^Show \d+ more overdue$/ }).click();
  const item = overdue.getByRole("listitem").filter({ hasText: "Send Alex the case study." });
  await expect(item).toBeVisible();
  await expect(item.getByRole("link", { name: "Alex Rivera" })).toBeVisible();
  await expect(pane(page).getByText("8 overdue")).toBeVisible();
  await expect(page.getByTestId("summary")).toContainText("8 follow-ups overdue");

  // Hold the save back: the item leaves before the server replies.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/activities/*", async (route) => {
    if (route.request().method() === "PATCH") await held;
    await route.continue();
  });
  await item.getByRole("checkbox", { name: "Mark done: Send Alex the case study." }).click();
  await expect(item).toHaveCount(0);
  await expect(pane(page).getByText("7 overdue")).toBeVisible();
  await expect(page.getByTestId("summary")).toContainText("7 follow-ups overdue");
  release();
  await expect(page.getByText("Follow-up done.")).toBeVisible();
  await page.unroute("**/api/activities/*");

  await page.reload();
  await expect(pane(page).getByRole("list", { name: "Overdue" })).toBeVisible();
  for (const name of [/^Show \d+ more overdue$/, /^Show \d+ more next 7 days$/]) {
    const more = pane(page).getByRole("button", { name });
    if (await more.count()) await more.click();
  }
  // Gone from the follow-ups; it can still show under Recent activity, because it was just logged.
  for (const list of ["Overdue", "Next 7 days"]) {
    await expect(pane(page).getByRole("list", { name: list }).getByText("Send Alex the case study.")).toHaveCount(0);
  }
  await expect(pane(page).getByRole("list", { name: "Recent activity" }).getByText("Send Alex the case study.")).toBeVisible();
  // It stays on its timeline, marked done.
  await open(page, "/contacts?q=alex rivera");
  await page.getByRole("cell", { name: "Alex Rivera", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Done: Send Alex the case study." })).toBeChecked();
});

test("follow-ups are grouped, with Later folded", async ({ page }) => {
  await open(page, "/");
  const d = await data(page);
  // Mockup 4: the first 4 overdue and the first 3 for the next 7 days, then "Show N more" for the rest.
  // The sample data has more than that in both groups.
  for (const [title, all, shown] of [["Overdue", d.follow_ups.overdue.length, 4], ["Next 7 days", d.follow_ups.upcoming.length, 3]] as const) {
    expect(all).toBeGreaterThan(shown);
    const items = pane(page).getByRole("list", { name: title }).getByRole("listitem");
    await expect(items).toHaveCount(shown);
    const more = pane(page).getByRole("button", { name: `Show ${all - shown} more ${title.toLowerCase()}` });
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await more.click();
    await expect(items).toHaveCount(all);
    const fewer = pane(page).getByRole("button", { name: `Show fewer ${title.toLowerCase()}` });
    await expect(fewer).toHaveAttribute("aria-expanded", "true");
    await fewer.click();
    await expect(items).toHaveCount(shown);
  }
  const later = pane(page).getByRole("button", { name: `Later (${d.follow_ups.later.length})` });
  await expect(later).toHaveAttribute("aria-expanded", "false");
  await later.click();
  await expect(later).toHaveAttribute("aria-expanded", "true");
  await expect(pane(page).getByRole("list", { name: "Later" }).getByRole("listitem")).toHaveCount(d.follow_ups.later.length);

  const recent = pane(page).getByRole("list", { name: "Recent activity" }).getByRole("listitem");
  await expect(recent).toHaveCount(6);
  await pane(page).getByRole("button", { name: "Show all 10" }).click();
  await expect(recent).toHaveCount(10);
  await recent.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/(deals|contacts)\/\d+$/);
});

test("the pane folds and opens, keeps its state after a refresh, and shows the counts on the strip", async ({ page }) => {
  await open(page, "/");
  const d = await data(page);
  const hide = page.getByRole("button", { name: "Hide follow-ups" });
  await expect(hide).toHaveAttribute("aria-expanded", "true");
  const revenue = page.getByRole("region", { name: "Revenue won by month" });
  const openWidth = (await revenue.boundingBox())!.width;

  await hide.click();
  const show = page.getByRole("button", { name: "Show follow-ups" });
  await expect(show).toHaveAttribute("aria-expanded", "false");
  await expect(show).toBeFocused();
  await expect(page.getByTestId("strip-overdue")).toHaveText(String(d.follow_ups.overdue.length));
  await expect(page.getByTestId("strip-upcoming")).toHaveText(String(d.follow_ups.upcoming.length));
  // The charts widen to fill the space.
  await expect.poll(async () => (await revenue.boundingBox())!.width).toBeGreaterThan(openWidth + 200);

  await page.reload();
  await expect(page.getByRole("button", { name: "Show follow-ups" })).toBeVisible();
  await page.getByRole("button", { name: "Show follow-ups" }).click();
  await expect(page.getByRole("button", { name: "Hide follow-ups" })).toBeFocused();
  await page.reload();
  await expect(page.getByRole("button", { name: "Hide follow-ups" })).toBeVisible();
});

test("the pane appears on the dashboard only", async ({ page }) => {
  await open(page, "/deals");
  await expect(pane(page)).toHaveCount(0);
});
