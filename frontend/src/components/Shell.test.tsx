import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../lib/api";
import { formatDate } from "../lib/dates";
import { readToday } from "../lib/useToday";
import { Page, Shell } from "./Shell";

function renderShell(route = "/") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Page label="Dashboard">Dashboard page</Page>} />
            <Route path="pipeline" element={<Page className="wide">Pipeline page</Page>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { queryClient };
}

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Shell", () => {
  it("shows the sections, marks the current one and shows today's date", async () => {
    const user = userEvent.setup();
    renderShell();
    const sections = screen.getByRole("navigation", { name: "Sections" });
    expect(sections).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "Dashboard" })).toHaveTextContent("Dashboard page");
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Organizations" })).toHaveAttribute("href", "/organizations");

    const today = readToday();
    expect(screen.getByText(formatDate(today).replace(/ \d{4}$/, ""), { exact: false })).toHaveAttribute(
      "datetime",
      today,
    );

    await user.click(screen.getByRole("link", { name: "Pipeline" }));
    expect(screen.getByText("Pipeline page")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pipeline" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  it("has the Dark mode button at the foot of the rail, between the sections and the date (N7)", () => {
    renderShell();
    const sections = screen.getByRole("navigation", { name: "Sections" });
    const toggle = screen.getByRole("button", { name: "Dark mode" });
    const date = document.querySelector("time")!;

    expect(sections.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle.parentElement).toBe(sections.parentElement);
  });

  it("checks for the backend every few seconds while it's out of reach, and refreshes everything once it's back (N5)", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const { queryClient } = renderShell();
    const refresh = vi.spyOn(queryClient, "invalidateQueries");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await act(() => expect(api("/meta")).rejects.toThrow("Can't reach Accountable"));
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach Accountable.");

    // Still out of reach: the banner stays and nothing is refreshed.
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue(json({}));
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();

    // Back in reach, it stops checking.
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
