import { join } from "node:path";
import { expect, open, test } from "./fixtures";

// The app has no sign-in, so it must only be reachable from this computer and this app (spec, Security).

const ROOT = join(import.meta.dirname, "..");

test.beforeEach(async ({ servers }) => {
  servers.reseed();
});

test.describe("another website", () => {
  // The browser reports the blocked requests in the console, which is the point.
  test.use({ allowConsole: [/CORS|Failed to load resource|Access to fetch/] });

  test("can't read or change data", async ({ page, servers }) => {
    // A page on another origin, standing in for a website open in another tab.
    const otherOrigin = "http://localhost:9";
    await page.route(`${otherOrigin}/**`, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Other site</title>" }));
    await page.goto(`${otherOrigin}/attack`);

    const attempts = await page.evaluate(
      async ({ api, web }) => {
        const outcome = async (request: () => Promise<Response>) => {
          try {
            const response = await request();
            return { status: response.status, body: await response.text() };
          } catch (error) {
            return { blocked: String(error) };
          }
        };
        const body = JSON.stringify({ name: "Planted by another site" });
        return {
          readApi: await outcome(() => fetch(`${api}/api/contacts`)),
          readViaVite: await outcome(() => fetch(`${web}/api/contacts`)),
          writeJson: await outcome(() => fetch(`${api}/api/organizations`, { method: "POST", headers: { "Content-Type": "application/json" }, body })),
          // A "simple" request skips the preflight, so the server itself must refuse it.
          writePlain: await outcome(() => fetch(`${api}/api/organizations`, { method: "POST", headers: { "Content-Type": "text/plain" }, body, mode: "no-cors" })),
          writeForm: await outcome(() =>
            fetch(`${web}/api/organizations`, { method: "POST", body: new URLSearchParams({ name: "Planted by a form" }), mode: "no-cors" }),
          ),
        };
      },
      { api: servers.apiUrl, web: servers.url },
    );

    expect(attempts.readApi).toHaveProperty("blocked");
    expect(attempts.readViaVite).toHaveProperty("blocked");
    expect(attempts.writeJson).toHaveProperty("blocked");

    // Whatever got through, nothing was saved.
    const names: string[] = (await (await page.request.get(`${servers.apiUrl}/api/organizations`)).json()).map((o: { name: string }) => o.name);
    expect(names).toHaveLength(16);
    expect(names.some((n) => n.startsWith("Planted"))).toBe(false);
  });
});

test("a request naming another host is refused", async ({ request, servers }) => {
  const reply = await request.get(`${servers.apiUrl}/api/contacts`, { headers: { Host: "evil.example" } });
  expect(reply.status()).toBe(400);
});

test("no CORS headers are sent", async ({ request, servers }) => {
  const reply = await request.get(`${servers.apiUrl}/api/meta`, { headers: { Origin: "http://localhost:9" } });
  expect(reply.headers()["access-control-allow-origin"]).toBeUndefined();
});

test("Vite serves only the frontend, never the rest of the repo", async ({ request, servers }) => {
  const outside = await request.get(`${servers.url}/@fs/${ROOT.replaceAll("\\", "/")}/pyproject.toml`);
  expect(await outside.text()).not.toContain("[project]");
  const up = await request.get(`${servers.url}/../pyproject.toml`);
  expect(await up.text()).not.toContain("[project]");
});

test("website links are http or https and open with noopener noreferrer", async ({ page, request, servers }) => {
  const refused = await request.post(`${servers.apiUrl}/api/organizations`, {
    data: { name: "Script Link Co", website: "javascript:alert(1)" },
  });
  expect(refused.status()).toBe(422);

  await open(page, "/organizations?q=northwind traders");
  const link = page.getByRole("link", { name: "northwind.example" });
  await expect(link).toHaveAttribute("href", /^https:\/\//);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("saved text with HTML in it shows as text", async ({ page, request, servers }) => {
  const name = `<img src=x onerror="window.__planted=1"><b>Bold</b> & Co`;
  const created = await request.post(`${servers.apiUrl}/api/organizations`, {
    data: { name, notes: "<script>window.__planted=2</script>Notes" },
  });
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  await open(page, `/organizations/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText("<script>window.__planted=2</script>Notes")).toBeVisible();
  await expect(page.locator("main b, main img, main script")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __planted?: number }).__planted)).toBeUndefined();

  await open(page, "/organizations");
  await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
});
