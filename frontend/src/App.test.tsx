import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "./test/render";
import { dashboard, dealRow } from "./test/pagesFixtures";

/** The app at `address`. The router reads the address when it's made, so each test loads a fresh one. */
async function renderAppAt(address: string) {
  window.history.replaceState(null, "", address);
  vi.resetModules();
  const { App } = await import("./App");
  return render(<App />);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.doUnmock("./pages/DealsPage");
  window.history.replaceState(null, "", "/");
});

describe("App", () => {
  it("opens the Dashboard at the root, inside the rail", async () => {
    mockApi({ "/api/dashboard": { body: dashboard() } });
    await renderAppAt("/");
    expect(await screen.findByRole("heading", { name: "Dashboard", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
    expect(await screen.findByTestId("summary")).toBeInTheDocument();
  });

  it("routes each section to its page", async () => {
    mockApi({ "/api/deals": { body: [dealRow()] } });
    await renderAppAt("/deals");
    expect(await screen.findByRole("link", { name: "Fleet renewal" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("aria-current", "page");
  });

  it("says an unknown address doesn't exist, and keeps the rail (N4)", async () => {
    mockApi({});
    await renderAppAt("/nowhere");
    expect(await screen.findByRole("heading", { name: "This page doesn't exist." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the Dashboard" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
  });

  it("says a record address that couldn't be one doesn't exist (N4)", async () => {
    mockApi({});
    await renderAppAt("/contacts/abc");
    expect(await screen.findByRole("heading", { name: "This contact no longer exists." })).toBeInTheDocument();
  });

  it.each([
    ["an error", new Error("The deals table broke")],
    ["anything else", "The deals table broke"],
  ])("shows a message, keeping the rail, when a screen throws %s", async (_, thrown) => {
    vi.doMock("./pages/DealsPage", () => ({
      DealsPage: () => {
        throw thrown;
      },
    }));
    // React reports the error it caught. The test is about what the user sees instead.
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockApi({});
    await renderAppAt("/deals");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong on this screen. Refresh the page to try again.",
    );
    expect(screen.getByText("The deals table broke")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("makeQueryClient", () => {
  it("retries a read once after a passing failure, but not an answer from the server or a lost connection", async () => {
    // Loaded together, so the errors are the very classes the app checks for.
    const { makeQueryClient } = await import("./App");
    const { ApiError, ConnectionLost } = await import("./lib/api");
    const retry = makeQueryClient().getDefaultOptions().queries?.retry as (failures: number, error: Error) => boolean;

    expect(retry(0, new TypeError("Failed to parse"))).toBe(true);
    expect(retry(1, new TypeError("Failed to parse"))).toBe(false);
    expect(retry(0, new ApiError(500, "Something went wrong."))).toBe(false);
    expect(retry(0, new ConnectionLost())).toBe(false);
  });
});
