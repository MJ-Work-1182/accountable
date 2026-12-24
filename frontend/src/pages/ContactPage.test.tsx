import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { contact, emptyTimeline, formReplies, notFound, renderPage, serverError } from "../test/pagesFixtures";
import { ContactPage } from "./ContactPage";

const TIMELINE = "/api/contacts/10/timeline?limit=50";

function renderContact(route = "/contacts/10") {
  return renderPage(<ContactPage />, { route, path: "contacts/:id" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ContactPage", () => {
  it("shows the contact's details, deals and timeline", async () => {
    mockApi({ "/api/contacts/10": { body: contact() }, [TIMELINE]: { body: emptyTimeline } });
    renderContact();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Maria Lopez", level: 1 })).toBeInTheDocument();
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByRole("link", { name: "Northwind Traders" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(details).getByText("Head of Operations")).toBeInTheDocument();
    expect(within(details).getByRole("link", { name: "maria@northwind.example" })).toHaveAttribute(
      "href",
      "mailto:maria@northwind.example",
    );
    expect(within(details).getByText("555-0100")).toBeInTheDocument();

    const deals = screen.getByRole("region", { name: "Deals" });
    expect(within(deals).getByRole("link", { name: "Fleet renewal" })).toHaveAttribute("href", "/deals/100");
    expect(within(deals).getByText("$48,000")).toBeInTheDocument();
    expect(within(deals).getByText("Late")).toBeInTheDocument();
    expect(within(deals).getByText("15 Jan 2027")).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Timeline" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to contacts" })).toHaveAttribute("href", "/contacts");
  });

  it("says None for missing details, and offers no Add deal without an organization", async () => {
    const bare = contact({
      organization_id: null,
      organization_name: null,
      job_title: null,
      email: null,
      phone: null,
      deals: [],
    });
    mockApi({ "/api/contacts/10": { body: bare }, [TIMELINE]: { body: emptyTimeline } });
    renderContact();

    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getAllByText("None")).toHaveLength(4);
    const deals = screen.getByRole("region", { name: "Deals" });
    expect(within(deals).getByText("Not the main contact on any deal.")).toBeInTheDocument();
    expect(within(deals).queryByRole("button", { name: "Add deal" })).not.toBeInTheDocument();
  });

  it("says the contact no longer exists when the server can't find it", async () => {
    mockApi({ "/api/contacts/99": notFound });
    renderContact("/contacts/99");
    expect(await screen.findByRole("heading", { name: "This contact no longer exists." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Contacts" })).toHaveAttribute("href", "/contacts");
  });

  it("says the contact no longer exists for an address that couldn't be one, without asking", () => {
    const fetchMock = mockApi({});
    renderContact("/contacts/abc");
    expect(screen.getByRole("heading", { name: "This contact no longer exists." })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({
      "/api/contacts/10": () => (fail ? serverError : { body: contact() }),
      [TIMELINE]: { body: emptyTimeline },
    });
    const user = userEvent.setup();
    renderContact();

    expect(await screen.findByText("Couldn't load this contact. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Maria Lopez", level: 1 })).toBeInTheDocument();
  });

  it("opens the edit form, and the add deal form for this contact", async () => {
    mockApi({ ...formReplies, "/api/contacts/10": { body: contact() }, [TIMELINE]: { body: emptyTimeline } });
    const user = userEvent.setup();
    renderContact();

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    const form = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(form).findByText("Maria Lopez")).toBeInTheDocument();
  });

  it("deletes after confirming, then goes back to the contacts", async () => {
    mockApi({
      "/api/contacts/10": { body: contact() },
      [TIMELINE]: { body: emptyTimeline },
      "/api/contacts/10/delete-preview": {
        body: { name: "Maria Lopez", message: "Delete Maria Lopez? This can't be undone." },
      },
      "DELETE /api/contacts/10": { status: 204, body: undefined },
      "/api/contacts": { body: [] },
    });
    const user = userEvent.setup();
    renderContact();

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact" });
    await within(dialog).findByText("Delete Maria Lopez? This can't be undone.");
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));

    expect(await screen.findByTestId("elsewhere")).toHaveTextContent("/contacts");
    expect(await screen.findByText("Contact deleted.")).toBeInTheDocument();
  });
});
