import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { dealRow, emptyTimeline, formReplies, notFound, renderPage, serverError } from "../test/pagesFixtures";
import { DealPage } from "./DealPage";

const TIMELINE = "/api/deals/100/timeline?limit=50";

function renderDeal(route = "/deals/100") {
  return renderPage(<DealPage />, { route, path: "deals/:id" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DealPage: R3", () => {
  it("shows the deal's details and timeline", async () => {
    mockApi({ "/api/deals/100": { body: dealRow({ late: true }) }, [TIMELINE]: { body: emptyTimeline } });
    renderDeal();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Fleet renewal", level: 1 })).toBeInTheDocument();
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByRole("link", { name: "Northwind Traders" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(details).getByRole("link", { name: "Maria Lopez" })).toHaveAttribute("href", "/contacts/10");
    expect(within(details).getByLabelText("Stage")).toHaveValue("proposal");
    expect(within(details).getByText("$48,000")).toBeInTheDocument();
    expect(within(details).getByText("50%")).toBeInTheDocument();
    expect(within(details).getByText("$24,000")).toBeInTheDocument();
    expect(within(details).getByText("15 Jan 2027")).toBeInTheDocument();
    expect(within(details).getByText("Late")).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Timeline" })).toBeInTheDocument();
  });

  it("says None without a main contact, and Closed deal instead of expected revenue once closed", async () => {
    const won = dealRow({ main_contact_id: null, main_contact_name: null, stage: "won", probability: 100 });
    mockApi({ "/api/deals/100": { body: won }, [TIMELINE]: { body: emptyTimeline } });
    renderDeal();

    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getByText("None")).toBeInTheDocument();
    expect(within(details).getByText("Closed deal")).toBeInTheDocument();
    expect(within(details).queryByText("Late")).not.toBeInTheDocument();
  });

  it("says the deal no longer exists when the server can't find it", async () => {
    mockApi({ "/api/deals/7": notFound });
    renderDeal("/deals/7");
    expect(await screen.findByRole("heading", { name: "This deal no longer exists." })).toBeInTheDocument();
  });

  it("says the deal no longer exists for an address that couldn't be one (N4)", () => {
    mockApi({});
    renderDeal("/deals/0");
    expect(screen.getByRole("heading", { name: "This deal no longer exists." })).toBeInTheDocument();
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({
      "/api/deals/100": () => (fail ? serverError : { body: dealRow() }),
      [TIMELINE]: { body: emptyTimeline },
    });
    const user = userEvent.setup();
    renderDeal();

    expect(await screen.findByText("Couldn't load this deal. Try again.")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Fleet renewal", level: 1 })).toBeInTheDocument();
  });

  it("changes the stage from the dropdown and says what changed", async () => {
    let stage = "proposal";
    const fetchMock = mockApi({
      "/api/deals/100": () => ({ body: dealRow({ stage: stage as "proposal" }) }),
      [TIMELINE]: { body: emptyTimeline },
      "PATCH /api/deals/100": () => {
        stage = "negotiation";
        return { body: dealRow({ stage: "negotiation", probability: 75 }) };
      },
    });
    const user = userEvent.setup();
    renderDeal();

    await user.selectOptions(await screen.findByLabelText("Stage"), "negotiation");
    expect(await screen.findByText("Moved to Negotiation. Probability 75%.")).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ stage: "negotiation" });
    expect(await screen.findByLabelText("Stage")).toHaveValue("negotiation");
  });

  it("says what else changed when the deal is marked Won", async () => {
    mockApi({
      "/api/deals/100": { body: dealRow() },
      [TIMELINE]: { body: emptyTimeline },
      "PATCH /api/deals/100": { body: dealRow({ stage: "won", probability: 100, close_date: "2026-01-02" }) },
    });
    const user = userEvent.setup();
    renderDeal();

    await user.selectOptions(await screen.findByLabelText("Stage"), "won");
    expect(
      await screen.findByText("Marked as Won. Close date set to 2026-01-02, probability 100%."),
    ).toBeInTheDocument();
  });

  it("says why when the stage can't be changed", async () => {
    mockApi({
      "/api/deals/100": { body: dealRow() },
      [TIMELINE]: { body: emptyTimeline },
      "PATCH /api/deals/100": { status: 422, body: { detail: "That stage isn't allowed." } },
    });
    const user = userEvent.setup();
    renderDeal();

    await user.selectOptions(await screen.findByLabelText("Stage"), "lost");
    expect(await screen.findByText("Couldn't change the stage. That stage isn't allowed.")).toBeInTheDocument();
    expect(screen.getByLabelText("Stage")).toBeEnabled();
  });

  it("opens the edit form", async () => {
    mockApi({ ...formReplies, "/api/deals/100": { body: dealRow() }, [TIMELINE]: { body: emptyTimeline } });
    const user = userEvent.setup();
    renderDeal();

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  });

  it("deletes after confirming, then goes back to the deals", async () => {
    mockApi({
      "/api/deals/100": { body: dealRow() },
      [TIMELINE]: { body: emptyTimeline },
      "/api/deals/100/delete-preview": {
        body: { name: "Fleet renewal", message: "Delete Fleet renewal? This can't be undone." },
      },
      "DELETE /api/deals/100": { status: 204, body: undefined },
    });
    const user = userEvent.setup();
    renderDeal();

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal" });
    await within(dialog).findByText("Delete Fleet renewal? This can't be undone.");
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));

    expect(await screen.findByTestId("elsewhere")).toHaveTextContent("/deals");
    expect(await screen.findByText("Deal deleted.")).toBeInTheDocument();
  });
});
