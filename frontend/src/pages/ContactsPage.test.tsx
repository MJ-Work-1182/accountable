import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { contact, contactRow, formReplies, renderPage, serverError } from "../test/pagesFixtures";
import { ContactsPage } from "./ContactsPage";

const contacts = [
  contactRow(),
  contactRow({
    id: 11,
    name: "Owen Brady",
    status: "lead",
    organization_id: null,
    organization_name: null,
    job_title: null,
    email: null,
    phone: null,
    last_activity: null,
  }),
  contactRow({
    id: 12,
    name: "Ana Souza",
    status: "customer",
    organization_name: "Cedar Valley Health",
    email: "ana@cedar.example",
    phone: "555-0199",
    last_activity: "2026-11-03T15:00:00Z",
  }),
];

function renderContacts(route = "/contacts") {
  return renderPage(<ContactsPage />, { route, path: "contacts" });
}

/** The names in the table, top to bottom. */
function names() {
  const table = screen.getByRole("table");
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ContactsPage", () => {
  it("lists the contacts by name, with their details", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    renderContacts();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    expect(await screen.findByRole("table")).toBeInTheDocument();
    expect(names()).toEqual(["Ana Souza", "Maria Lopez", "Owen Brady"]);
    expect(screen.getByRole("link", { name: "Maria Lopez" })).toHaveAttribute("href", "/contacts/10");
    expect(screen.getByText("maria@northwind.example")).toBeInTheDocument();
    expect(screen.getByText("555-0100")).toBeInTheDocument();
    expect(screen.getByText("20 Dec 2026")).toBeInTheDocument();
  });

  it("filters by status with a count on each, together with search (T6)", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    const user = userEvent.setup();
    renderContacts();

    const filters = await screen.findByRole("group", { name: "Status" });
    expect(within(filters).getByRole("button", { name: /^All/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(filters).getByRole("button", { name: /^Lead/ }));
    expect(names()).toEqual(["Owen Brady"]);
    expect(within(filters).getByRole("button", { name: /^Lead/ })).toHaveAttribute("aria-pressed", "true");

    await user.click(within(filters).getByRole("button", { name: /^All/ }));
    expect(names()).toHaveLength(3);

    await user.click(within(filters).getByRole("button", { name: /^Customer/ }));
    await user.type(screen.getByRole("searchbox", { name: "Search contacts" }), "Northwind");
    expect(screen.getByText('No contacts match "Northwind".')).toBeInTheDocument();
  });

  it("starts filtered by a status in the address", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    renderContacts("/contacts?status=qualified");
    await screen.findByRole("table");
    expect(names()).toEqual(["Maria Lopez"]);
  });

  it("ignores a status in the address that isn't one", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    renderContacts("/contacts?status=vip");
    await screen.findByRole("table");
    expect(names()).toHaveLength(3);
  });

  it("finds contacts by organization", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    const user = userEvent.setup();
    renderContacts();

    await user.type(await screen.findByRole("searchbox", { name: "Search contacts" }), "cedar");
    expect(names()).toEqual(["Ana Souza"]);
  });

  it("sorts status from lead to customer, and by every other column", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    const user = userEvent.setup();
    renderContacts();
    await screen.findByRole("table");

    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(names()).toEqual(["Owen Brady", "Maria Lopez", "Ana Souza"]);

    for (const header of ["Organization", "Job title", "Email", "Phone", "Last activity"]) {
      await user.click(screen.getByRole("button", { name: header }));
      expect(screen.getByRole("columnheader", { name: header })).toHaveAttribute("aria-sort", "ascending");
      // Blanks sort last.
      expect(names().at(-1)).toBe("Owen Brady");
    }
  });

  it("opens a contact by its name", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    const user = userEvent.setup();
    renderContacts();

    await user.click(await screen.findByRole("link", { name: "Ana Souza" }));
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("/contacts/12");
  });

  it("opens a contact from anywhere on its row", async () => {
    mockApi({ "/api/contacts": { body: contacts } });
    const user = userEvent.setup();
    renderContacts();

    await user.click(await screen.findByText("Cedar Valley Health"));
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("/contacts/12");
  });

  it("says when there are no contacts yet", async () => {
    mockApi({ ...formReplies, "/api/contacts": { body: [] } });
    const user = userEvent.setup();
    renderContacts();

    expect(await screen.findByText("No contacts yet. Add the first one.")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Add contact" });
    await user.click(buttons[buttons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
  });

  it("says a failed read failed, and Try again reads it again", async () => {
    let fail = true;
    mockApi({ "/api/contacts": () => (fail ? serverError : { body: contacts }) });
    const user = userEvent.setup();
    renderContacts();

    expect(await screen.findByText("Couldn't load the contacts. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("opens the add and edit forms", async () => {
    mockApi({ ...formReplies, "/api/contacts": { body: contacts }, "/api/contacts/10": { body: contact() } });
    const user = userEvent.setup();
    renderContacts();

    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Edit Maria Lopez" }));
    expect(await screen.findByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  });

  it("asks before deleting a contact", async () => {
    mockApi({
      "/api/contacts": { body: contacts },
      "/api/contacts/11/delete-preview": { body: { name: "Owen Brady", message: "Delete Owen Brady?" } },
    });
    const user = userEvent.setup();
    renderContacts();

    await user.click(await screen.findByRole("button", { name: "Delete Owen Brady" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact" });
    expect(await within(dialog).findByText("Delete Owen Brady?")).toBeInTheDocument();
  });
});
