import type { Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// Criteria 2 and 3: organizations, contacts and deals can be added, found, sorted, edited and deleted.

test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

const panel = (page: Page, title: string) => page.getByRole("dialog", { name: title });
const firstColumn = (page: Page) => page.locator("tbody tr td:first-child");

async function choose(page: Page, field: string | RegExp, option: RegExp | string, scope = panel(page, "Add deal")) {
  await scope.getByLabel(field, typeof field === "string" ? { exact: true } : undefined).click();
  await page.getByRole("listbox").getByRole("option", { name: option }).first().click();
}

test.describe("organizations", () => {
  test("add, search, sort, edit and delete from the table", async ({ page }) => {
    await open(page, "/organizations");
    await page.getByRole("button", { name: "Add organization" }).click();
    const add = panel(page, "Add organization");
    await add.getByRole("button", { name: "Save organization" }).click();
    await expect(add.getByText("Enter a name.")).toBeVisible();
    await add.getByLabel("Name", { exact: true }).fill("Quillfield Press");
    await add.getByLabel("Website").fill("quillfield.example");
    await add.getByLabel("Industry").fill("Publishing");
    await add.getByRole("button", { name: "Save organization" }).click();
    await expect(add).toBeHidden();
    await expect(page.getByText("Organization saved.")).toBeVisible();
    await expect(page.getByText("1–17 of 17 organizations")).toBeVisible();

    // Search ignores case and finds linked text.
    await page.getByRole("searchbox", { name: "Search organizations" }).fill("QUILL");
    await expect(firstColumn(page)).toHaveText(["Quillfield Press"]);
    const row = page.getByRole("row").filter({ hasText: "Quillfield Press" });
    await expect(row.getByRole("link", { name: "quillfield.example" })).toHaveAttribute("href", "https://quillfield.example");

    // Edit from the table.
    await page.getByRole("button", { name: "Edit Quillfield Press" }).click();
    const edit = panel(page, "Edit organization");
    await expect(edit.getByLabel("Name", { exact: true })).toHaveValue("Quillfield Press");
    await edit.getByLabel("Name", { exact: true }).fill("Quillfield Books");
    await edit.getByRole("button", { name: "Save organization" }).click();
    await expect(edit).toBeHidden();
    await page.getByRole("searchbox", { name: "Search organizations" }).fill("quillfield");
    await expect(firstColumn(page)).toHaveText(["Quillfield Books"]);

    // Delete from the table.
    await page.getByRole("button", { name: "Delete Quillfield Books" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("Delete Quillfield Books? This can't be undone.");
    await confirm.getByRole("button", { name: "Delete organization" }).click();
    await expect(page.getByText("Organization deleted.")).toBeVisible();
    await expect(page.getByText('No organizations match "quillfield".')).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByText("1–16 of 16 organizations")).toBeVisible();
  });

  test("sorts ascending then descending", async ({ page }) => {
    await open(page, "/organizations");
    await page.getByRole("button", { name: "Name" }).click();
    // Name is the default ascending sort, so the first click turns it to descending.
    await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");
    await expect(firstColumn(page).first()).toHaveText("Westbrook Outfitters");
    await page.getByRole("button", { name: "Name" }).click();
    await expect(firstColumn(page).first()).toHaveText("Bluefin Analytics");

    await page.getByRole("button", { name: "Open value" }).click();
    await expect(page.getByRole("columnheader", { name: "Open value" })).toHaveAttribute("aria-sort", "ascending");
    await expect(page).toHaveURL(/sort=open_value/);
  });

  test("an organization with deals can't be deleted (D2)", async ({ page }) => {
    await open(page, "/organizations");
    await page.getByRole("button", { name: "Delete Northwind Traders" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByRole("heading", { name: "This organization can't be deleted" })).toBeVisible();
    await expect(dialog).toContainText(/Northwind Traders has \d+ deals?, so it can't be deleted\./);
    await expect(dialog.getByRole("button", { name: "Delete organization" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  });

  test("its page shows details, contacts and deals, and adds with the organization filled in (R1)", async ({ page }) => {
    await open(page, "/organizations");
    await page.getByRole("cell", { name: "Northwind Traders", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Northwind Traders", level: 1 })).toBeVisible();
    await expect(page.getByText("Twelve stores across the Midwest.", { exact: false })).toBeVisible();
    const contacts = page.getByRole("region", { name: "Contacts" });
    await expect(contacts.getByRole("link", { name: "Maria Lopez" })).toBeVisible();
    const deals = page.getByRole("region", { name: "Deals" });
    expect(await deals.getByRole("listitem").count()).toBeGreaterThan(0);

    await contacts.getByRole("button", { name: "Add contact" }).click();
    const add = panel(page, "Add contact");
    await expect(add.getByLabel(/^Organization/)).toContainText("Northwind Traders");
    await add.getByLabel("Name", { exact: true }).fill("Nadia Brooks");
    await add.getByRole("button", { name: "Save contact" }).click();
    await expect(add).toBeHidden();
    await expect(contacts.getByRole("link", { name: "Nadia Brooks" })).toBeVisible();

    await deals.getByRole("button", { name: "Add deal" }).click();
    await expect(panel(page, "Add deal").getByLabel("Organization", { exact: true })).toContainText("Northwind Traders");
  });
});

test.describe("contacts", () => {
  test("add, search, edit and delete from the table", async ({ page }) => {
    await open(page, "/contacts");
    await page.getByRole("button", { name: "Add contact" }).click();
    const add = panel(page, "Add contact");
    await add.getByLabel("Name", { exact: true }).fill("Søren Ålund");
    await add.getByLabel("Status").selectOption("qualified");
    await choose(page, /^Organization/, /Redwood Freight/, add);
    await add.getByLabel("Email").fill("not an email");
    await add.getByRole("button", { name: "Save contact" }).click();
    await expect(add.getByText(/Enter an email/)).toBeVisible();
    await add.getByLabel("Email").fill("soren@redwood.example");
    await add.getByRole("button", { name: "Save contact" }).click();
    await expect(add).toBeHidden();
    await expect(page.getByText("Contact saved.")).toBeVisible();

    await page.getByRole("searchbox", { name: "Search contacts" }).fill("soren alund");
    await expect(firstColumn(page)).toHaveText(["Søren Ålund"]);
    // Search takes in the organization's name too.
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("redwood soren");
    await expect(firstColumn(page)).toHaveText(["Søren Ålund"]);

    await page.getByRole("button", { name: "Edit Søren Ålund" }).click();
    const edit = panel(page, "Edit contact");
    await edit.getByLabel("Job title").fill("Fleet Manager");
    await edit.getByRole("button", { name: "Save contact" }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByRole("row").filter({ hasText: "Søren Ålund" })).toContainText("Fleet Manager");

    await page.getByRole("button", { name: "Delete Søren Ålund" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("Delete Søren Ålund?");
    await confirm.getByRole("button", { name: "Delete contact" }).click();
    await expect(page.getByText("Contact deleted.")).toBeVisible();
    await expect(page.getByText('No contacts match "redwood soren".')).toBeVisible();
  });

  test("the status filter works with search (T6)", async ({ page }) => {
    await open(page, "/contacts");
    const status = page.getByRole("group", { name: "Status" });
    await expect(status.getByRole("button", { name: "All 50" })).toHaveAttribute("aria-pressed", "true");
    await expect(status.getByRole("button", { name: "Lead 20" })).toBeVisible();
    await expect(status.getByRole("button", { name: "Qualified 14" })).toBeVisible();
    await expect(status.getByRole("button", { name: "Customer 16" })).toBeVisible();

    await status.getByRole("button", { name: /^Customer/ }).click();
    await expect(page.getByText("1–16 of 16 contacts")).toBeVisible();
    await expect(page).toHaveURL(/status=customer/);
    await page.getByRole("searchbox", { name: "Search contacts" }).fill("northwind");
    const rows = page.locator("tbody tr");
    expect(await rows.count()).toBeGreaterThan(0);
    for (const row of await rows.all()) {
      await expect(row).toContainText("Customer");
      await expect(row).toContainText("Northwind");
    }
    await status.getByRole("button", { name: /^Lead/ }).click();
    for (const row of await rows.all()) await expect(row).toContainText("Lead");
  });

  test("its page shows details, deals where they're the main contact, and its timeline (R2)", async ({ page }) => {
    await open(page, "/contacts?q=maria lopez");
    await page.getByRole("cell", { name: "Maria Lopez", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Maria Lopez", level: 1 })).toBeVisible();
    const details = page.getByRole("region", { name: "Details" });
    await expect(details.getByRole("link", { name: "Northwind Traders" })).toBeVisible();
    await expect(details).toContainText("Head of Operations");
    await expect(page.getByRole("region", { name: "Timeline" })).toBeVisible();
    const deals = page.getByRole("region", { name: "Deals" });
    const first = deals.getByRole("link").first();
    const name = (await first.textContent())!;
    await first.click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  });

  test("deleting from its page goes back to the table (D4)", async ({ page }) => {
    await open(page, "/contacts?q=alex rivera");
    await page.getByRole("cell", { name: "Alex Rivera", exact: true }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete contact" }).click();
    await expect(page).toHaveURL(/\/contacts$/);
    await expect(page.getByText("1–49 of 49 contacts")).toBeVisible();
  });
});

test.describe("deals", () => {
  // Only the missing-deal test causes a 404, which Chrome logs as a console error.
  test.use({ allowConsole: [/status of 404/] });
  test("a deal can't be saved without an organization, and Add \"Northwind\" makes one", async ({ page }) => {
    await open(page, "/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    const add = panel(page, "Add deal");
    await add.getByLabel("Name", { exact: true }).fill("Shelf labels");
    await add.getByLabel("Value (USD)").fill("9,500");
    await add.getByLabel("Close date").fill("2030-05-01");
    await add.getByRole("button", { name: "Save deal" }).click();
    await expect(add.getByText("Choose an organization.")).toBeVisible();

    await add.getByLabel("Organization", { exact: true }).click();
    await page.getByRole("combobox", { name: "Search organizations" }).fill("Northwind");
    // "Northwind Traders" exists, but "Northwind" doesn't, so it can be added.
    await page.getByRole("option", { name: 'Add "Northwind"' }).click();
    const newOrg = page.getByRole("dialog", { name: "Add organization" });
    await expect(newOrg.getByLabel("Name", { exact: true })).toHaveValue("Northwind");
    await newOrg.getByRole("button", { name: "Save organization" }).click();
    await expect(newOrg).toBeHidden();
    await expect(add.getByLabel("Organization", { exact: true })).toHaveText("Northwind");
    await add.getByRole("button", { name: "Save deal" }).click();
    await expect(add).toBeHidden();
    await expect(page.getByText("Deal saved.")).toBeVisible();

    await page.getByRole("searchbox", { name: "Search deals" }).fill("shelf labels");
    const row = page.getByRole("row").filter({ hasText: "Shelf labels" });
    await expect(row).toContainText("Northwind");
    await expect(row).toContainText("$9,500");
    await expect(row).toContainText("New");
    await expect(row).toContainText("10%");
    await expect(row).toContainText("$950");
  });

  test("edit, sort and delete from the table", async ({ page }) => {
    await open(page, "/deals");
    await page.getByRole("button", { name: "Value" }).click();
    await page.getByRole("button", { name: "Value" }).click();
    await expect(page.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
    const top = firstColumn(page).first();
    const name = (await top.textContent())!.replace("Late", "").trim();

    await page.getByRole("button", { name: `Edit ${name}` }).click();
    const edit = panel(page, "Edit deal");
    await edit.getByLabel("Value (USD)").fill("999999");
    await edit.getByRole("button", { name: "Save deal" }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByRole("row").filter({ hasText: name })).toContainText("$999,999");

    await page.getByRole("button", { name: `Delete ${name}` }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText(`Delete ${name}?`);
    await confirm.getByRole("button", { name: "Delete deal" }).click();
    await expect(page.getByText("Deal deleted.")).toBeVisible();
    await expect(page.getByText("1–50 of 59 deals")).toBeVisible();
  });

  test("late deals carry a Late chip (T9)", async ({ page }) => {
    await open(page, "/deals");
    const late = page.locator("tbody tr").filter({ has: page.getByText("Late", { exact: true }) });
    expect(await late.count()).toBeGreaterThan(0);
    await expect(late.first()).not.toContainText("Won");
  });

  test("its page shows everything and changes stage right there (R3)", async ({ page }) => {
    await open(page, "/pipeline");
    const card = page.getByRole("region", { name: "Proposal", exact: true }).locator("li[data-deal-id]").first();
    const name = (await card.locator("div").first().locator("span").first().textContent())!;
    await card.click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    const details = page.getByRole("region", { name: "Details" });
    for (const label of ["Organization", "Main contact", "Stage", "Value", "Probability", "Expected", "Close date"]) {
      await expect(details.getByText(label, { exact: true })).toBeVisible();
    }
    await details.getByLabel("Stage").selectOption("negotiation");
    await expect(page.getByText("Moved to Negotiation. Probability 75%.")).toBeVisible();
    await expect(details).toContainText("75%");
    await expect(page.getByRole("region", { name: "Timeline" })).toContainText("Moved from Proposal to Negotiation");

    await details.getByLabel("Stage").selectOption("lost");
    await expect(page.getByText(/^Marked as Lost\./)).toBeVisible();
    await expect(details).toContainText("0%");
    await expect(details).toContainText("Closed deal");
  });

  test("a missing deal and a bad address say so (N4)", async ({ page }) => {
    await open(page, "/deals/999999");
    await expect(page.getByRole("heading", { name: "This deal no longer exists." })).toBeVisible();
    await open(page, "/deals/abc");
    await expect(page.getByRole("heading", { name: "This deal no longer exists." })).toBeVisible();
    await page.getByRole("link", { name: "Back to deals" }).click();
    await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  });
});
