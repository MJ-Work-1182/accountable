import type { Page } from "@playwright/test";
import { expect, open, test } from "./fixtures";

// Q3 and N3: keyboard, focus ring, contrast, chart summaries, reduced motion and the two window sizes.

const SCREENS = ["/", "/pipeline", "/deals", "/contacts", "/organizations"] as const;

test.beforeAll(async ({ servers }) => {
  servers.reseed();
});

type Mode = "light" | "dark";

/** Opens every page in the given mode, as if the Dark mode button had been pressed on an earlier visit. */
async function useMode(page: Page, mode: Mode) {
  if (mode === "dark") await page.addInitScript(() => window.localStorage.setItem("accountable.theme", "dark"));
}

/** Waits until a screen has its data on it. */
async function settle(page: Page, path: string) {
  await open(page, path);
  if (path === "/") await expect(page.getByRole("region", { name: "Headline figures" })).toBeVisible();
  else if (path === "/pipeline") await expect(page.locator("[data-deal-id]").first()).toBeVisible();
  else await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.waitForTimeout(700); // charts finish drawing in
}

/** Every text element whose contrast with what's behind it is below WCAG AA. */
function contrastProblems(): string[] {
  const parse = (color: string): number[] | null => {
    const m = color.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [parts[0], parts[1], parts[2], parts[3] ?? 1];
  };
  const luminance = ([r, g, b]: number[]) => {
    const f = (c: number) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const blend = (top: number[], bottom: number[]) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  };
  const background = (element: Element | null): number[] => {
    const layers: number[][] = [];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const bg = parse(style.backgroundColor);
      if (bg && bg[3] > 0) {
        layers.push(bg);
        if (bg[3] >= 1) break;
      }
    }
    return layers.reduceRight((under, layer) => blend(layer, under), [255, 255, 255, 1]);
  };

  const problems: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!element || seen.has(element) || !node.textContent?.trim()) continue;
    seen.add(element);
    if (element.closest("svg, .visually-hidden, [aria-hidden='true'], [data-sonner-toaster]")) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || Number(style.opacity) === 0) continue;
    if ((element as HTMLButtonElement).disabled || element.closest("button:disabled")) continue;
    const fg = parse(style.color);
    if (!fg) continue;
    const bg = background(element);
    const color = fg[3] < 1 ? blend(fg, bg) : fg;
    const [l1, l2] = [luminance(color), luminance(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) problems.push(`${ratio.toFixed(2)}:1 "${node.textContent.trim().slice(0, 40)}" (${style.color} on rgb(${bg.slice(0, 3).join(", ")}))`);
  }
  return problems;
}

for (const mode of ["light", "dark"] as const) {
  test(`text meets AA contrast on every screen in ${mode} mode`, async ({ page }) => {
    await useMode(page, mode);
    await checkContrastEverywhere(page);
    expect(await page.locator("html").getAttribute("data-theme")).toBe(mode === "dark" ? "dark" : null);
  });
}

async function checkContrastEverywhere(page: Page) {
  for (const path of SCREENS) {
    await settle(page, path);
    expect(await page.evaluate(contrastProblems), `contrast on ${path}`).toEqual([]);
  }
  // A record page with a timeline, and an open form.
  await open(page, "/contacts?q=maria lopez");
  await page.getByRole("cell", { name: "Maria Lopez", exact: true }).click();
  await expect(page.getByRole("region", { name: "Timeline" }).locator("ol > li").first()).toBeVisible();
  expect(await page.evaluate(contrastProblems), "contrast on a contact page").toEqual([]);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Edit contact" })).toBeVisible();
  await page.waitForTimeout(300);
  expect(await page.evaluate(contrastProblems), "contrast on the contact form").toEqual([]);
}

test("every control can be reached by keyboard, with a visible focus ring", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of SCREENS) {
    await settle(page, path);
    const controls = await page.evaluate(() => {
      const selector = "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";
      return [...document.querySelectorAll(selector)].filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && !el.closest("[aria-hidden='true']");
      }).length;
    });
    const reached = new Set<string>();
    const labels = new Set<string>();
    const noRing: string[] = [];
    await page.locator("body").focus();
    for (let i = 0; i < controls + 5; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const hasRing = (node: Element) => {
          const style = getComputedStyle(node);
          return (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2) || style.boxShadow !== "none";
        };
        // The search box draws its ring around the whole box, with :focus-within.
        const ring = hasRing(el) || (el.parentElement !== null && el.parentElement.matches(":focus-within") && hasRing(el.parentElement));
        const all = [...document.querySelectorAll("*")];
        return { key: `${el.tagName}#${all.indexOf(el)}`, label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40), ring };
      });
      if (!info) continue;
      reached.add(info.key);
      labels.add(info.label);
      if (!info.ring) noRing.push(info.label);
    }
    expect(noRing, `controls without a focus ring on ${path}`).toEqual([]);
    expect([...labels], `the Dark mode button reached by Tab on ${path}`).toContain("Dark mode");
    expect(reached.size, `controls reached by Tab on ${path}`).toBeGreaterThanOrEqual(controls);
  }
});

test("each chart has a text summary", async ({ page }) => {
  await settle(page, "/");
  for (const name of [/^Revenue won by month, /, /^Deals won and lost by month, /, /^Sales funnel for deals created/]) {
    await expect(page.getByRole("img", { name })).toBeAttached();
  }
});

test.describe("with reduced motion", () => {
  test.use({ colorScheme: "light" });

  test("animations are instant", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await settle(page, "/");
    const pane = page.getByRole("complementary", { name: "Follow-ups and recent activity" });
    expect(await pane.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    await page.getByRole("button", { name: "Hide follow-ups" }).click();
    await expect(pane).toHaveCSS("width", "84px");
    await page.getByRole("button", { name: "Show follow-ups" }).click();

    await settle(page, "/pipeline");
    const card = page.locator("[data-deal-id]").first();
    await card.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    const duration = await page.locator("[data-deal-id]").nth(1).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration.split(",").every((d) => parseFloat(d) === 0)).toBe(true);
    await page.keyboard.press("Escape");
  });
});

for (const { size, mode } of [
  { size: { width: 1280, height: 720 }, mode: "light" },
  { size: { width: 1440, height: 900 }, mode: "light" },
  { size: { width: 1280, height: 720 }, mode: "dark" },
] as const) {
  test(`the layout works at ${size.width}×${size.height} in ${mode} mode`, async ({ page }) => {
    await useMode(page, mode);
    await page.setViewportSize(size);
    for (const path of SCREENS) {
      await settle(page, path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `sideways scroll on ${path}`).toBeLessThanOrEqual(0);
      // Nothing inside scrolls sideways either, except the board, whose six columns are at least 200px each (spec, Pipeline).
      const inner = await page.evaluate(() =>
        [...document.querySelectorAll("main, section, aside")]
          .filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "visible")
          .map((el) => el.getAttribute("aria-label") ?? el.tagName),
      );
      expect(inner.filter((name) => !name.startsWith("New") && path !== "/pipeline"), `inner sideways scroll on ${path}`).toEqual([]);
      await expectRailFits(page, size.height);
    }
    await settle(page, "/");
    // Figures and the revenue chart are on screen without scrolling at 1440×900 (spec, Dashboard).
    if (size.width === 1440) {
      const revenue = (await page.getByRole("region", { name: "Revenue won by month" }).boundingBox())!;
      expect(revenue.y + revenue.height).toBeLessThanOrEqual(size.height);
      const overdue = (await page.getByRole("list", { name: "Overdue" }).boundingBox())!;
      expect(overdue.y).toBeLessThan(size.height);
    }
    // The funnel and the won/lost chart sit side by side without overlapping.
    const funnel = (await page.getByRole("region", { name: "Sales funnel" }).boundingBox())!;
    const wonLost = (await page.getByRole("region", { name: "Deals won and lost" }).boundingBox())!;
    expect(funnel.x + funnel.width).toBeLessThanOrEqual(wonLost.x);
    const svg = (await page.getByRole("region", { name: "Sales funnel" }).locator("svg").boundingBox())!;
    expect(svg.x + svg.width).toBeLessThanOrEqual(funnel.x + funnel.width);
  });
}

/** The rail holds the Dark mode button above the date, without scrolling or running off the window. */
async function expectRailFits(page: Page, windowHeight: number) {
  const toggle = page.getByRole("button", { name: "Dark mode" });
  const rail = toggle.locator("..");
  expect(await rail.evaluate((el) => el.scrollHeight - el.clientHeight), "the rail scrolls").toBeLessThanOrEqual(0);
  const button = (await toggle.boundingBox())!;
  const date = (await rail.locator("time").boundingBox())!;
  expect(button.y + button.height, "the button sits above the date").toBeLessThanOrEqual(date.y);
  expect(date.y + date.height, "the date is on screen").toBeLessThanOrEqual(windowHeight);
}
