import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { dealRow, formReplies, renderPage, serverError } from "../test/pagesFixtures";
import { DealsPage } from "./DealsPage";

const deals = [
  dealRow(),
  dealRow({
    id: 101,
    name: "Warehouse sensors",
    organization_name: "Cedar Valley Health",
    main_contact_id: null,
    main_contact_name: null,
    stage: "new",
    value: 10000,
    probability: 10,
    expected: 1000,
    close_date: "2026-12-01",
    late: true,
  }),
  dealRow({
    id: 102,
    name: "Old contract",
    main_contact_name: "Ana Souza",
    stage: "won",
    value: 90000,
    probability: 100,
    expected: null,
    close_date: "2026-06-30",
  }),
];

function renderDeals(route = "/deals") {
  return renderPage(<DealsPage />, { route, path: "deals" });
}

/** The names in the table, top to bottom. */
function names() {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DealsPage", () => {
  it("lists the deals by close date, with their figures", async () => {
    mockApi({ "/api/deals": { body: deals } });
    renderDeals();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    await screen.findByRole("table");
    expect(names()).toEqual(["Old contract", "Warehouse sensors", "Fleet renewal"]);
    const late = screen.getByRole("row", { name: /Warehouse sensors/ });
    expect(within(late).getByText("Late")).toBeInTheDocument();
    expect(within(late).getByText("1 Dec 2026")).toBeInTheDocument();
    const fleet = screen.getByRole("row", { name: /Fleet renewal/ });
    expect(within(fleet).getByText("$48,000")).toBeInTheDocument();
    expect(within(fleet).getByText("50%")).toBeInTheDocument();
    expect(within(fleet).getByText("$24,000")).toBeInTheDocument();
  });

  it("sorts the Stage column in pipeline order, and sorts by every other column", async () => {
    mockApi({ "/api/deals": { body: deals } });
    const user = userEvent.setup();
    renderDeals();
    await screen.findByRole("table");

    await user.click(screen.getByRole("button", { name: "Stage" }));
    expect(names()).toEqual(["Warehouse sensors", "Fleet renewal", "Old contract"]);
    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(names()).toEqual(["Warehouse sensors", "Fleet renewal", "Old contract"]);
    await user.click(screen.getByRole("button", { name: "Expected revenue" }));
    // A closed deal has no expected revenue, so it sorts last.
    expect(names()).toEqual(["Warehouse sensors", "Fleet renewal", "Old contract"]);

    for (const header of ["Name", "Organization", "Main contact", "Probability"]) {
      await user.click(screen.getByRole("button", { name: header }));
      expect(screen.getByRole("columnheader", { name: header })).toHaveAttribute("aria-sort", "ascending");
    }
  });

  it("finds deals by stage name", async () => {
    mockApi({ "/api/deals": { body: deals } });
    const user = userEvent.setup();
    renderDeals();

    await user.type(await screen.findByRole("searchbox", { name: "Search deals" }), "won");
    expect(names()).toEqual(["Old contract"]);
  });

  it("opens a deal by its name", async () => {
    mockApi({ "/api/deals": { body: deals } });
    const user = userEvent.setup();
    renderDeals();

    await user.click(await screen.findByRole("link", { name: "Fleet renewal" }));
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("/deals/100");
  });

  it("opens a deal from anywhere on its row", async () => {
    mockApi({ "/api/deals": { body: deals } });
    const user = userEvent.setup();
    renderDeals();

    await user.click(await screen.findByText("Cedar Valley Health"));
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("/deals/101");
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({ "/api/deals": () => (fail ? serverError : { body: deals }) });
    const user = userEvent.setup();
    renderDeals();

    expect(await screen.findByText("Couldn't load the deals. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("offers to add the first deal when there are none", async () => {
    mockApi({ ...formReplies, "/api/deals": { body: [] } });
    const user = userEvent.setup();
    renderDeals();

    expect(await screen.findByText("No deals yet. Add the first one.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Add deal" });
    await user.click(buttons[buttons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("opens the add and edit forms", async () => {
    mockApi({ ...formReplies, "/api/deals": { body: deals }, "/api/deals/100": { body: deals[0] } });
    const user = userEvent.setup();
    renderDeals();

    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Edit Fleet renewal" }));
    expect(await screen.findByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  });

  it("asks before deleting a deal", async () => {
    mockApi({
      "/api/deals": { body: deals },
      "/api/deals/102/delete-preview": { body: { name: "Old contract", message: "Delete Old contract?" } },
    });
    const user = userEvent.setup();
    renderDeals();

    await user.click(await screen.findByRole("button", { name: "Delete Old contract" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal" });
    expect(await within(dialog).findByText("Delete Old contract?")).toBeInTheDocument();
  });
});
