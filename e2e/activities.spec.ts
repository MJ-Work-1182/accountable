import type { Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// Criterion 5: activities and timelines (A1 to A6, S4).

test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

const timeline = (page: Page) => page.getByRole("region", { name: "Timeline" });
const entries = (page: Page) => timeline(page).locator("ol > li");

function plainDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function log(page: Page, type: "Note" | "Call" | "Email", text: string, followUp?: string) {
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("radio", { name: type }).click();
  await form.getByLabel("What happened?").fill(text);
  if (followUp) await form.getByLabel(/^Follow up/).fill(followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged.").first()).toBeVisible();
  await expect(form.getByLabel("What happened?")).toHaveValue("");
}

async function openContact(page: Page, name: string) {
  await open(page, `/contacts?q=${encodeURIComponent(name)}`);
  await page.getByRole("cell", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("log a note, call and email with a follow-up on a contact, newest first", async ({ page }) => {
  await openContact(page, "Alex Rivera");
  await expect(timeline(page).getByText("Nothing logged yet.")).toBeVisible();

  await log(page, "Note", "Met at the trade fair.");
  await log(page, "Call", "Called about the pilot.", plainDate(3));
  await log(page, "Email", "Sent the price list.", plainDate(-2));

  await expect(entries(page)).toHaveCount(3);
  await expect(entries(page).nth(0)).toContainText("Sent the price list.");
  await expect(entries(page).nth(1)).toContainText("Called about the pilot.");
  await expect(entries(page).nth(2)).toContainText("Met at the trade fair.");

  await expect(entries(page).nth(0).getByText("Email", { exact: true })).toBeAttached();
  await expect(entries(page).nth(0)).toContainText(/Follow up .+ · Overdue/);
  await expect(entries(page).nth(1)).toContainText(/Follow up \d+ \w{3}/);
  await expect(entries(page).nth(1)).not.toContainText("Overdue");
  await expect(entries(page).nth(0)).toContainText(/Today \d\d:\d\d/);
});

test("an activity needs a description", async ({ page }) => {
  await openContact(page, "Alex Rivera");
  const form = page.getByRole("form", { name: "Log activity" });
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form.getByText(/Enter what happened|Describe what happened/)).toBeVisible();
  await expect(entries(page)).toHaveCount(0);
});

test("a deal's activity shows on its main contact's timeline, with the deal it came from", async ({ page }) => {
  await open(page, "/pipeline");
  const card = page
    .getByRole("region", { name: "Qualified", exact: true })
    .locator("li[data-deal-id]")
    .filter({ hasNot: page.getByText("No main contact") })
    .first();
  const dealName = (await card.locator("div").first().locator("span").first().textContent())!;
  const contactName = (await card.locator("div").nth(2).textContent())!;
  await card.click();
  await expect(page.getByRole("heading", { name: dealName, level: 1 })).toBeVisible();

  await log(page, "Call", "Walked through the proposal.", plainDate(5));
  await expect(entries(page).first()).toContainText("Walked through the proposal.");

  await page.getByRole("region", { name: "Details" }).getByRole("link", { name: contactName }).click();
  await expect(page.getByRole("heading", { name: contactName, level: 1 })).toBeVisible();
  const entry = entries(page).filter({ hasText: "Walked through the proposal." });
  await expect(entry).toHaveCount(1);
  await expect(entry.getByRole("link", { name: dealName })).toBeVisible();
});

test("a move adds a stage-change entry that can't be edited", async ({ page }) => {
  await open(page, "/pipeline");
  const card = page.getByRole("region", { name: "New", exact: true }).locator("li[data-deal-id]").first();
  const dealName = (await card.locator("div").first().locator("span").first().textContent())!;
  await card.click();
  await page.getByRole("region", { name: "Details" }).getByLabel("Stage").selectOption("qualified");
  const entry = entries(page).filter({ hasText: "Moved from New to Qualified" });
  await expect(entry).toHaveCount(1);
  await expect(entry.getByRole("button")).toHaveCount(0);
  await expect(entries(page).last()).toContainText("Created in New");
  await expect(page.getByRole("heading", { name: dealName, level: 1 })).toBeVisible();
});

test("a follow-up can be ticked done and unticked on a timeline", async ({ page }) => {
  await openContact(page, "Alex Rivera");
  await log(page, "Call", "Call back about pricing.", plainDate(-1));
  const entry = entries(page).filter({ hasText: "Call back about pricing." });
  await expect(entry).toContainText("Overdue");

  await entry.getByRole("checkbox", { name: "Mark done: Call back about pricing." }).check();
  await expect(entry.getByRole("checkbox", { name: "Done: Call back about pricing." })).toBeChecked();
  await expect(entry).not.toContainText("Overdue");
  await page.reload();
  await expect(entries(page).filter({ hasText: "Call back about pricing." }).getByRole("checkbox")).toBeChecked();

  await entries(page).filter({ hasText: "Call back about pricing." }).getByRole("checkbox").uncheck();
  await expect(entries(page).filter({ hasText: "Call back about pricing." })).toContainText("Overdue");
});

test("an activity can be edited and deleted", async ({ page }) => {
  await openContact(page, "Alex Rivera");
  await log(page, "Note", "First draft of a note.");

  await timeline(page).getByRole("button", { name: "Edit note: First draft of a note." }).click();
  const panel = page.getByRole("dialog", { name: "Edit activity" });
  await panel.getByLabel("What happened").fill("A better note.");
  await panel.getByRole("radio", { name: "Email" }).click();
  await panel.getByRole("button", { name: "Save activity" }).click();
  await expect(panel).toBeHidden();
  await expect(entries(page).first()).toContainText("A better note.");
  await expect(entries(page).first().getByText("Email", { exact: true })).toBeAttached();

  await timeline(page).getByRole("button", { name: "Delete email: A better note." }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(/Delete this email from \d+ \w{3} \d{4}\? This can't be undone\./);
  await confirm.getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("Activity deleted.")).toBeVisible();
  await expect(timeline(page).getByText("Nothing logged yet.")).toBeVisible();
});
