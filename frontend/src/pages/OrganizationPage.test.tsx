import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { formReplies, notFound, organization, renderPage, serverError } from "../test/pagesFixtures";
import { OrganizationPage } from "./OrganizationPage";

function renderOrganization(route = "/organizations/1") {
  return renderPage(<OrganizationPage />, { route, path: "organizations/:id" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OrganizationPage", () => {
  it("shows the organization's details, contacts and deals", async () => {
    mockApi({ "/api/organizations/1": { body: organization() } });
    renderOrganization();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Northwind Traders", level: 1 })).toBeInTheDocument();
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByRole("link", { name: "northwind.example" })).toHaveAttribute(
      "href",
      "https://www.northwind.example/",
    );
    expect(within(details).getByText("Logistics")).toBeInTheDocument();
    expect(within(details).getByText("$48,000")).toBeInTheDocument();
    expect(within(details).getByText("Prefers email.")).toBeInTheDocument();

    const contacts = screen.getByRole("region", { name: "Contacts" });
    expect(within(contacts).getByRole("link", { name: "Maria Lopez" })).toHaveAttribute("href", "/contacts/10");
    expect(within(contacts).getByText("Qualified")).toBeInTheDocument();
    expect(within(contacts).getByText("maria@northwind.example")).toBeInTheDocument();

    const deals = screen.getByRole("region", { name: "Deals" });
    expect(within(deals).getByRole("link", { name: "Fleet renewal" })).toHaveAttribute("href", "/deals/100");
    expect(within(deals).getByText("Late")).toBeInTheDocument();
    expect(within(deals).getByText("15 Jan 2027")).toBeInTheDocument();
  });

  it("says None for missing details, and that there are no contacts or deals yet", async () => {
    const bare = organization({ website: null, industry: null, notes: null, contacts: [], deals: [] });
    mockApi({ "/api/organizations/1": { body: bare } });
    renderOrganization();

    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getAllByText("None")).toHaveLength(2);
    expect(within(details).queryByText("Prefers email.")).not.toBeInTheDocument();
    expect(screen.getByText("No contacts here yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals with them yet.")).toBeInTheDocument();
  });

  it("says the organization no longer exists when the server can't find it", async () => {
    mockApi({ "/api/organizations/5": notFound });
    renderOrganization("/organizations/5");
    expect(await screen.findByRole("heading", { name: "This organization no longer exists." })).toBeInTheDocument();
  });

  it("says the organization no longer exists for an address that couldn't be one, without asking", () => {
    const fetchMock = mockApi({});
    renderOrganization("/organizations/1.5");
    expect(screen.getByRole("heading", { name: "This organization no longer exists." })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({ "/api/organizations/1": () => (fail ? serverError : { body: organization() }) });
    const user = userEvent.setup();
    renderOrganization();

    expect(await screen.findByText("Couldn't load this organization. Try again.")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Northwind Traders", level: 1 })).toBeInTheDocument();
  });

  it("opens the edit form, and the add contact and add deal forms for this organization", async () => {
    mockApi({ ...formReplies, "/api/organizations/1": { body: organization() } });
    const user = userEvent.setup();
    renderOrganization();

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("deletes after confirming, then goes back to the organizations", async () => {
    mockApi({
      "/api/organizations/1": { body: organization() },
      "/api/organizations/1/delete-preview": {
        body: { name: "Northwind Traders", message: "Delete Northwind Traders? This can't be undone." },
      },
      "DELETE /api/organizations/1": { status: 204, body: undefined },
    });
    const user = userEvent.setup();
    renderOrganization();

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization" });
    await within(dialog).findByText("Delete Northwind Traders? This can't be undone.");
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));

    expect(await screen.findByTestId("elsewhere")).toHaveTextContent("/organizations");
    expect(await screen.findByText("Organization deleted.")).toBeInTheDocument();
  });
});
