import type { Locator, Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// Each test changes the board, so each starts from fresh sample data.
test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const cards = (page: Page, name: string) => column(page, name).locator("[data-deal-id]");
const cardNamed = (page: Page, columnName: string, dealName: string) =>
  cards(page, columnName).filter({ has: page.getByText(dealName, { exact: true }) });

async function nameOf(card: Locator): Promise<string> {
  return (await card.locator("div").first().locator("span").first().textContent())!.trim();
}

/** Drags with the mouse in small steps, as a person would. `at` is how far down the target to let go (0 top, 1 bottom). */
async function drag(page: Page, card: Locator, target: Locator, at = 0.25) {
  await card.scrollIntoViewIfNeeded();
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  const startX = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  const endX = to.x + to.width / 2;
  const endY = to.y + to.height * at;
  await page.mouse.move(endX, endY, { steps: 20 });
  await page.mouse.move(endX, endY + 2, { steps: 3 });
  await page.mouse.up();
}

function todayShort(): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date());
}

test("one column per stage, in order, with totals", async ({ page }) => {
  await open(page, "/pipeline");
  const names = await page.locator("section[aria-label] h2").allTextContents();
  expect(names).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
  await expect(page.getByTestId("open-pipeline")).toHaveText(/^\$[\d,]+$/);
  await expect(page.getByTestId("expected-revenue")).toHaveText(/^\$[\d,]+$/);
  await expect(page.getByTestId("won-expected")).toHaveCount(0);
  await expect(cards(page, "Won")).toHaveCount(24);
});

test("dragging to another column changes stage and probability, and the Deals table shows both", async ({ page }) => {
  await open(page, "/pipeline");
  const card = cards(page, "New").first();
  const name = await nameOf(card);
  await drag(page, card, cards(page, "Proposal").first(), 0.2);

  const moved = cardNamed(page, "Proposal", name);
  await expect(moved).toBeVisible();
  await expect(moved).toContainText("50%");
  await expect(cardNamed(page, "New", name)).toHaveCount(0);
  await expect(cards(page, "Proposal").first()).toContainText(name);

  await page.getByRole("link", { name: "Deals" }).click();
  await page.getByRole("searchbox", { name: "Search deals" }).fill(name);
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");
});

test("dragging to Won sets today's close date and says what changed", async ({ page }) => {
  await open(page, "/pipeline");
  const card = cards(page, "Negotiation").first();
  const name = await nameOf(card);
  await drag(page, card, cards(page, "Won").first(), 0.2);

  await expect(page.getByText("Marked as Won. Close date set to today, probability 100%.")).toBeVisible();
  const moved = cardNamed(page, "Won", name);
  await expect(moved).toContainText("100%");
  await expect(moved).toContainText(todayShort());
  await expect(moved.getByText("Late")).toHaveCount(0);
});

test("a drop lower or higher in its own column stays after a refresh", async ({ page }) => {
  await open(page, "/pipeline");
  const before = await cards(page, "Qualified").locator("div:first-child > span:first-child").allTextContents();
  const first = before[0];

  // First card down below the third.
  await drag(page, cards(page, "Qualified").first(), cards(page, "Qualified").nth(2), 0.9);
  const expected = [before[1], before[2], first, ...before.slice(3)];
  const names = () => cards(page, "Qualified").locator("div:first-child > span:first-child").allTextContents();
  await expect.poll(names).toEqual(expected);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(names).toEqual(expected);

  // And the last card up to the top.
  const last = expected[expected.length - 1];
  await drag(page, cards(page, "Qualified").last(), cards(page, "Qualified").first(), 0.1);
  const after = [last, ...expected.slice(0, -1)];
  await expect.poll(names).toEqual(after);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(names).toEqual(after);
});

test("totals change as the card lands, before the server replies", async ({ page }) => {
  await open(page, "/pipeline");
  const newValue = page.getByTestId("new-value");
  const qualifiedValue = page.getByTestId("qualified-value");
  const newBefore = await newValue.textContent();
  const qualifiedBefore = await qualifiedValue.textContent();
  const expectedBefore = await page.getByTestId("expected-revenue").textContent();

  // Hold the server's reply back, so anything that changes now was worked out in the browser.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await drag(page, cards(page, "New").first(), cards(page, "Qualified").first(), 0.2);
  await expect(newValue).not.toHaveText(newBefore!);
  await expect(qualifiedValue).not.toHaveText(qualifiedBefore!);
  await expect(page.getByTestId("expected-revenue")).not.toHaveText(expectedBefore!);
  await expect(column(page, "New").getByLabel("7 deals")).toBeVisible();
  await expect(column(page, "Qualified").getByLabel("8 deals")).toBeVisible();
  release();
  await page.waitForLoadState("networkidle");
  await page.unroute("**/api/deals/*/move");
});

test("Add deal in a column starts at that stage and the deal goes to the top", async ({ page }) => {
  await open(page, "/pipeline");
  await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("negotiation");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("75");
  await dialog.getByLabel("Name", { exact: true }).fill("Board test deal");
  await dialog.getByLabel("Organization", { exact: true }).click();
  await page.getByRole("listbox").getByRole("option").first().click();
  await dialog.getByLabel("Value (USD)").fill("12000");
  await dialog.getByLabel("Close date").fill("2030-03-01");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(dialog).toBeHidden();
  await expect(cards(page, "Negotiation").first()).toContainText("Board test deal");
  await expect(cards(page, "Negotiation").first()).toContainText("$12,000");
});

test("late cards stand out", async ({ page }) => {
  await open(page, "/pipeline");
  const late = page.locator("[data-deal-id]").filter({ has: page.getByText("Late", { exact: true }) });
  // Wait for the board's cards to arrive before counting them.
  await expect(late.first()).toBeVisible();
  expect(await late.count()).toBeGreaterThan(0);
  await expect(late.first()).toHaveCSS("background-color", "rgb(253, 236, 241)");
  const onTime = page.locator("[data-deal-id]").filter({ hasNot: page.getByText("Late", { exact: true }) });
  await expect(onTime.first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
});

test("a card opens its deal when clicked", async ({ page }) => {
  await open(page, "/pipeline");
  const card = cards(page, "Proposal").first();
  const name = await nameOf(card);
  await card.click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
});

test("a card can be moved with the keyboard, and a screen reader hears where it is", async ({ page }) => {
  await open(page, "/pipeline");
  const card = cards(page, "New").first();
  const name = await nameOf(card);
  await card.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(`Picked up ${name}. It's in New, position 1 of 8.`)).toBeAttached();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(new RegExp(`^${name} is in Qualified, position \\d+ of 8\\.$`))).toBeAttached();
  await page.keyboard.press("Space");
  await expect(page.getByText(new RegExp(`^${name} dropped in Qualified, position \\d+ of 8\\.$`))).toBeAttached();
  await expect(cardNamed(page, "Qualified", name)).toContainText("25%");

  // Escape puts a card back.
  const other = cards(page, "Proposal").first();
  const otherName = await nameOf(other);
  await other.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(cardNamed(page, "Proposal", otherName)).toBeVisible();
  await expect(cardNamed(page, "Negotiation", otherName)).toHaveCount(0);

  // Enter opens the deal.
  await cardNamed(page, "Qualified", name).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
});
