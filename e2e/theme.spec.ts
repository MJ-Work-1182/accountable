import type { Locator, Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// N7 and N8: the Dark mode button, on every screen, remembered after a reload, with no light flash.

const SCREENS = ["/", "/pipeline", "/deals", "/contacts", "/organizations"] as const;

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const BLACK = "rgb(0, 0, 0)";
const MIDNIGHT = "rgb(7, 59, 76)"; // #073B4C
const RAISED = "rgb(14, 47, 58)"; // #0E2F3A, --raised in dark mode

test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

const toggle = (page: Page) => page.getByRole("button", { name: "Dark mode" });
const pageColor = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const mode = (page: Page) => page.locator("html").getAttribute("data-theme");

/** The color a surface paints: its own background, or the nearest one behind it that isn't see-through. */
function surface(locator: Locator) {
  return locator.evaluate((element) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const color = getComputedStyle(node).backgroundColor;
      if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") return color;
    }
    return null;
  });
}

async function openContactPage(page: Page) {
  await open(page, "/contacts?q=maria lopez");
  await page.getByRole("cell", { name: "Maria Lopez", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Maria Lopez", level: 1 })).toBeVisible();
}

test("a fresh visit opens in light mode", async ({ page }) => {
  await open(page, "/");
  expect(await mode(page)).not.toBe("dark");
  expect(await pageColor(page)).toBe(LIGHT_PAGE);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
});

test("the Dark mode button is on every section and on a record page", async ({ page }) => {
  for (const path of SCREENS) {
    await open(page, path);
    await expect(toggle(page), `the button on ${path}`).toBeVisible();
  }
  await openContactPage(page);
  await expect(toggle(page)).toBeVisible();
});

test("pressing the button turns the whole app dark at once, without a reload", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("region", { name: "Headline figures" })).toBeVisible();
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await toggle(page).click();

  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  expect(await mode(page)).toBe("dark");
  expect(await pageColor(page)).toBe(DARK_PAGE);
  expect(await surface(page.getByRole("region", { name: "Headline figures" }))).toBe(BLACK);
  expect(await surface(page.getByRole("region", { name: "Revenue won by month" }))).toBe(BLACK);
  expect(await surface(page.getByRole("complementary", { name: "Follow-ups and recent activity" }))).toBe(BLACK);
  expect(await surface(toggle(page).locator(".."))).toBe(MIDNIGHT); // the rail stays Midnight
  expect(await page.evaluate(() => "notReloaded" in window)).toBe(true);
});

test("the mode is remembered after a reload and across sections, and pressing again brings light back", async ({
  page,
}) => {
  await open(page, "/");
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  expect(await pageColor(page)).toBe(DARK_PAGE);

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline" }).click();
  await expect(page.locator("[data-deal-id]").first()).toBeVisible();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  expect(await pageColor(page)).toBe(DARK_PAGE);

  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  expect(await mode(page)).not.toBe("dark");
  expect(await pageColor(page)).toBe(LIGHT_PAGE);
});

test("a dark reload is dark before any of the app's JavaScript runs", async ({ page }) => {
  await open(page, "/");
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");

  // Hold back main.tsx, so only index.html, its inline script and its stylesheets have run.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/src/main.tsx", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await page.waitForFunction(() => document.body !== null && document.styleSheets.length >= 2);

  expect(await mode(page)).toBe("dark");
  expect(await page.locator("#root").evaluate((root) => root.childElementCount)).toBe(0);
  expect(await pageColor(page)).toBe(DARK_PAGE);

  release();
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
  await page.unroute("**/src/main.tsx");
});

test("in dark mode, forms, dialogs, pickers and messages sit on the raised surface", async ({ page }) => {
  await open(page, "/deals");
  await toggle(page).click();

  await page.getByRole("button", { name: "Add deal" }).first().click();
  const form = page.getByRole("dialog", { name: "Add deal" });
  await expect(form).toBeVisible();
  expect(await surface(form), "the deal form").toBe(RAISED);
  await form.getByLabel("Organization", { exact: true }).click();
  const list = page.getByRole("listbox");
  await expect(list.getByRole("option").first()).toBeVisible();
  expect(await surface(list), "the organization picker").toBe(RAISED);
  await page.keyboard.press("Escape");
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toBeHidden();

  await openContactPage(page);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  expect(await surface(confirm), "the delete dialog").toBe(RAISED);
  await confirm.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog", { name: "Edit contact" }).getByRole("button", { name: "Save contact" }).click();
  const message = page.locator("[data-sonner-toast]").filter({ hasText: "Contact saved." });
  await expect(message).toBeVisible();
  expect(await surface(message), "the message").toBe(RAISED);
});

test("an odd stored value opens light, and the button still works", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("accountable.theme", "purple"));
  await open(page, "/");
  expect(await mode(page)).not.toBe("dark");
  expect(await pageColor(page)).toBe(LIGHT_PAGE);

  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  expect(await pageColor(page)).toBe(DARK_PAGE);
});
