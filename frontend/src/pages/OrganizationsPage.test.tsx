import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { formReplies, organization, organizationRow, renderPage, serverError } from "../test/pagesFixtures";
import { OrganizationsPage } from "./OrganizationsPage";

const organizations = [
  organizationRow(),
  organizationRow({
    id: 2,
    name: "Cedar Valley Health",
    website: null,
    industry: "Healthcare",
    notes: "Met at the trade fair.",
    contact_count: 3,
    open_deal_count: 0,
    open_value: 0,
  }),
];

function renderOrganizations(route = "/organizations") {
  return renderPage(<OrganizationsPage />, { route, path: "organizations" });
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

describe("OrganizationsPage", () => {
  it("lists the organizations by name, with a short website link", async () => {
    mockApi({ "/api/organizations": { body: organizations } });
    renderOrganizations();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    await screen.findByRole("table");
    expect(names()).toEqual(["Cedar Valley Health", "Northwind Traders"]);
    const website = screen.getByRole("link", { name: "northwind.example" });
    expect(website).toHaveAttribute("href", "https://www.northwind.example/");
    expect(website).toHaveAttribute("target", "_blank");
    expect(website).toHaveAttribute("title", "https://www.northwind.example/");
    expect(screen.getByText("$48,000")).toBeInTheDocument();
  });

  it("opens a website without opening the organization", async () => {
    mockApi({ "/api/organizations": { body: organizations } });
    const user = userEvent.setup();
    renderOrganizations();

    await user.click(await screen.findByRole("link", { name: "northwind.example" }));
    expect(screen.queryByTestId("elsewhere")).not.toBeInTheDocument();
  });

  it("opens an organization by its name", async () => {
    mockApi({ "/api/organizations": { body: organizations } });
    const user = userEvent.setup();
    renderOrganizations();

    await user.click(await screen.findByRole("link", { name: "Cedar Valley Health" }));
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("/organizations/2");
  });

  it("opens an organization from anywhere on its row", async () => {
    mockApi({ "/api/organizations": { body: organizations } });
    const user = userEvent.setup();
    renderOrganizations();

    await user.click(await screen.findByText("Healthcare"));
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("/organizations/2");
  });

  it("sorts by every column", async () => {
    mockApi({ "/api/organizations": { body: organizations } });
    const user = userEvent.setup();
    renderOrganizations();
    await screen.findByRole("table");

    await user.click(screen.getByRole("button", { name: "Open value" }));
    expect(names()).toEqual(["Cedar Valley Health", "Northwind Traders"]);
    await user.click(screen.getByRole("button", { name: "Contacts" }));
    expect(names()).toEqual(["Northwind Traders", "Cedar Valley Health"]);
    for (const header of ["Industry", "Website", "Open deals"]) {
      await user.click(screen.getByRole("button", { name: header }));
      expect(screen.getByRole("columnheader", { name: header })).toHaveAttribute("aria-sort", "ascending");
    }
  });

  it("finds organizations by their notes", async () => {
    mockApi({ "/api/organizations": { body: organizations } });
    const user = userEvent.setup();
    renderOrganizations();

    await user.type(await screen.findByRole("searchbox", { name: "Search organizations" }), "trade fair");
    expect(names()).toEqual(["Cedar Valley Health"]);
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({ "/api/organizations": () => (fail ? serverError : { body: organizations }) });
    const user = userEvent.setup();
    renderOrganizations();

    expect(await screen.findByText("Couldn't load the organizations. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("offers to add the first organization when there are none", async () => {
    mockApi({ ...formReplies, "/api/organizations": { body: [] } });
    const user = userEvent.setup();
    renderOrganizations();

    expect(await screen.findByText("No organizations yet. Add the first one.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Add organization" });
    await user.click(buttons[buttons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  });

  it("opens the add and edit forms", async () => {
    mockApi({
      ...formReplies,
      "/api/organizations": { body: organizations },
      "/api/organizations/1": { body: organization() },
    });
    const user = userEvent.setup();
    renderOrganizations();

    await user.click(await screen.findByRole("button", { name: "Add organization" }));
    expect(await screen.findByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Edit Northwind Traders" }));
    expect(await screen.findByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  });

  it("asks before deleting an organization", async () => {
    mockApi({
      "/api/organizations": { body: organizations },
      "/api/organizations/2/delete-preview": {
        body: { name: "Cedar Valley Health", message: "Delete Cedar Valley Health and its 3 contacts?" },
      },
    });
    const user = userEvent.setup();
    renderOrganizations();

    await user.click(await screen.findByRole("button", { name: "Delete Cedar Valley Health" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization" });
    expect(await within(dialog).findByText("Delete Cedar Valley Health and its 3 contacts?")).toBeInTheDocument();
  });
});
