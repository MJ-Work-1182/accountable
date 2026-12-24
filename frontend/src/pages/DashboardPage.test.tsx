import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { dashboard, renderPage, serverError } from "../test/pagesFixtures";
import { DashboardPage } from "./DashboardPage";

const FOLLOW_UP = "Mark done: Call about the renewal";

function renderDashboard() {
  return renderPage(<DashboardPage />, { route: "/", path: "/" });
}

beforeEach(() => window.localStorage.clear());

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DashboardPage", () => {
  it("shows the summary, figures and follow-ups", async () => {
    mockApi({ "/api/dashboard": { body: dashboard() } });
    renderDashboard();
    expect(screen.getByRole("heading", { name: "Dashboard", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    expect(await screen.findByTestId("summary")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Follow-ups and recent activity" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: FOLLOW_UP })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fleet renewal" })).toHaveAttribute("href", "/deals/100");
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({ "/api/dashboard": () => (fail ? serverError : { body: dashboard() }) });
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText("Couldn't load the dashboard. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("summary")).toBeInTheDocument();
  });

  it("takes a ticked follow-up off the list and marks it done", async () => {
    let done = false;
    const fetchMock = mockApi({
      "/api/dashboard": () => ({
        body: done ? dashboard({ follow_ups: { overdue: [], upcoming: [], later: [] } }) : dashboard(),
      }),
      "PATCH /api/activities/7": () => {
        done = true;
        return { body: {} };
      },
    });
    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole("checkbox", { name: FOLLOW_UP }));
    expect(screen.queryByRole("checkbox", { name: FOLLOW_UP })).not.toBeInTheDocument();
    expect(await screen.findByText("Follow-up done.")).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ follow_up_done: true });
    expect(screen.queryByRole("checkbox", { name: FOLLOW_UP })).not.toBeInTheDocument();
  });

  it("puts a follow-up back and says so when marking it done fails", async () => {
    mockApi({
      "/api/dashboard": { body: dashboard() },
      "PATCH /api/activities/7": serverError,
    });
    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole("checkbox", { name: FOLLOW_UP }));
    expect(await screen.findByText('Couldn\'t mark "Call about the renewal" done. Try again.')).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: FOLLOW_UP })).not.toBeChecked();
  });
});
