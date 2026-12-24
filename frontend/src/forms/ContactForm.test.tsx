import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeContact, makeOrganization } from "../test/boardAndFormFixtures";
import { mockApi, renderWithProviders } from "../test/render";
import ContactForm from "./ContactForm";

const northwind = makeOrganization(1, "Northwind Traders", { industry: "Logistics" });
const cedar = makeOrganization(2, "Cedar Valley Health");
const organizations = [northwind, cedar];
const maria = {
  ...makeContact(10, "Maria Lopez", northwind),
  status: "customer" as const,
  email: "maria@example.com",
  phone: "555-0100",
  job_title: "Buyer",
  deals: [],
};

function renderForm(props: { id?: number; defaults?: { organization_id?: number } } = {}) {
  const onClose = vi.fn();
  renderWithProviders(<ContactForm {...props} onClose={onClose} />);
  return { onClose };
}

const sentBody = (fetchMock: ReturnType<typeof mockApi>, method: string, url: string) => {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && init?.method === method);
  return call && JSON.parse(String(call[1]?.body));
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ContactForm: adding", () => {
  it("checks the name and email before sending anything (F2, F5)", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "/api/organizations": { body: organizations } });
    renderForm();
    const name = await screen.findByLabelText("Name");
    await user.type(screen.getByLabelText(/Email/), "maria.example.com");
    await user.click(screen.getByRole("button", { name: "Save contact" }));

    expect(await screen.findByText("Enter a name.")).toBeInTheDocument();
    expect(screen.getByText("Enter an email address such as maria@example.com.")).toBeInTheDocument();
    expect(name).toHaveFocus();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("starts at the organization it was opened from and saves a tidied contact", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations": { body: organizations },
      "POST /api/contacts": { status: 201, body: maria },
    });
    const { onClose } = renderForm({ defaults: { organization_id: 2 } });
    await screen.findByLabelText("Name");
    const dialog = screen.getByRole("dialog", { name: "Add contact" });
    expect(within(dialog).getByLabelText(/Organization/)).toHaveTextContent("Cedar Valley Health");

    await user.type(within(dialog).getByLabelText("Name"), " Maria Lopez ");
    await user.selectOptions(within(dialog).getByLabelText("Status"), "qualified");
    await user.type(within(dialog).getByLabelText(/Job title/), "Buyer");
    await user.type(within(dialog).getByLabelText(/Email/), "maria@example.com");
    await user.click(within(dialog).getByRole("button", { name: "Save contact" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "POST", "/api/contacts")).toEqual({
      name: "Maria Lopez",
      status: "qualified",
      organization_id: 2,
      email: "maria@example.com",
      phone: null,
      job_title: "Buyer",
    });
  });

  it("can leave the organization out with No organization", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations": { body: organizations },
      "POST /api/contacts": { status: 201, body: maria },
    });
    const { onClose } = renderForm({ defaults: { organization_id: 1 } });
    await user.type(await screen.findByLabelText("Name"), "Maria Lopez");
    await user.click(screen.getByLabelText(/Organization/));
    expect(screen.getByRole("option", { name: /Northwind Traders/ })).toHaveTextContent(
      "Northwind Traders · Logistics",
    );
    await user.click(screen.getByRole("option", { name: "No organization" }));
    expect(screen.getByLabelText(/Organization/)).toHaveTextContent("No organization");

    await user.click(screen.getByRole("button", { name: "Save contact" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "POST", "/api/contacts")).toMatchObject({ organization_id: null });
  });

  it("adds a new organization from the picker and selects it (F3)", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations": { body: organizations },
      "/api/organizations/industries": { body: [] },
      "POST /api/organizations": { status: 201, body: makeOrganization(9, "Zeta Labs", { industry: "Research" }) },
      "POST /api/contacts": { status: 201, body: maria },
    });
    const { onClose } = renderForm();
    await user.type(await screen.findByLabelText("Name"), "Maria Lopez");
    await user.click(screen.getByLabelText(/Organization/));
    await user.type(screen.getByLabelText("Search organizations"), "Zeta Labs");
    await user.click(screen.getByRole("option", { name: 'Add "Zeta Labs"' }));

    const small = await screen.findByRole("dialog", { name: "Add organization" });
    expect(within(small).getByLabelText("Name")).toHaveValue("Zeta Labs");
    expect(within(small).queryByLabelText(/Notes/)).not.toBeInTheDocument();
    await user.click(within(small).getByRole("button", { name: "Save organization" }));

    await vi.waitFor(() => expect(screen.queryByRole("dialog", { name: "Add organization" })).not.toBeInTheDocument());
    expect(screen.getByLabelText(/Organization/)).toHaveTextContent("Zeta Labs");
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Save contact" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "POST", "/api/contacts")).toMatchObject({ organization_id: 9 });
  });

  it("keeps the small form open when the new organization can't be saved, and Cancel leaves the contact form", async () => {
    const user = userEvent.setup();
    mockApi({
      "/api/organizations": { body: organizations },
      "/api/organizations/industries": { body: ["Research"] },
      "POST /api/organizations": {
        status: 422,
        body: { detail: "Check the highlighted fields.", fields: { website: "That address doesn't look right." } },
      },
    });
    renderForm();
    await screen.findByLabelText("Name");
    await user.click(screen.getByLabelText(/Organization/));
    await user.type(screen.getByLabelText("Search organizations"), "Zeta");
    await user.click(screen.getByRole("option", { name: 'Add "Zeta"' }));

    const small = await screen.findByRole("dialog", { name: "Add organization" });
    await user.click(within(small).getByRole("button", { name: "Save organization" }));
    expect(await within(small).findByText("That address doesn't look right.")).toBeInTheDocument();

    await user.click(within(small).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Add organization" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Organization/)).toHaveTextContent("No organization");
  });

  it("shows why a save failed", async () => {
    const user = userEvent.setup();
    mockApi({
      "/api/organizations": { body: organizations },
      "POST /api/contacts": { status: 500, body: { detail: "Something went wrong. Try again." } },
    });
    const { onClose } = renderForm();
    await user.type(await screen.findByLabelText("Name"), "Maria Lopez");
    await user.click(screen.getByRole("button", { name: "Save contact" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the contact. Try again.");
    expect(screen.getByLabelText("Name")).toHaveValue("Maria Lopez");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("ContactForm: editing", () => {
  it("starts from the saved contact and saves changes to it", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations": { body: organizations },
      "/api/contacts/10": { body: maria },
      "PATCH /api/contacts/10": { body: maria },
    });
    const { onClose } = renderForm({ id: 10 });
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    const name = await screen.findByLabelText("Name");
    const dialog = screen.getByRole("dialog", { name: "Edit contact" });
    expect(name).toHaveValue("Maria Lopez");
    expect(within(dialog).getByLabelText("Status")).toHaveValue("customer");
    expect(within(dialog).getByLabelText(/Organization/)).toHaveTextContent("Northwind Traders");
    expect(within(dialog).getByLabelText(/Job title/)).toHaveValue("Buyer");
    expect(within(dialog).getByLabelText(/Email/)).toHaveValue("maria@example.com");
    expect(within(dialog).getByLabelText(/Phone/)).toHaveValue("555-0100");

    await user.clear(within(dialog).getByLabelText(/Phone/));
    await user.click(within(dialog).getByRole("button", { name: "Save contact" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "PATCH", "/api/contacts/10")).toEqual({
      name: "Maria Lopez",
      status: "customer",
      organization_id: 1,
      email: "maria@example.com",
      phone: null,
      job_title: "Buyer",
    });
  });

  it("says when what it needs can't be read, and tries again (F11)", async () => {
    const user = userEvent.setup();
    let reads = 0;
    mockApi({
      "/api/organizations": { body: organizations },
      "/api/contacts/10": () =>
        ++reads === 1 ? { status: 500, body: { detail: "Something went wrong. Try again." } } : { body: maria },
    });
    const { onClose } = renderForm({ id: 10 });
    expect(await screen.findByText("Couldn't load what this form needs. Try again.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Organization/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Name")).toHaveValue("Maria Lopez");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("says so when the organizations can't be read for a new contact", async () => {
    const user = userEvent.setup();
    let reads = 0;
    mockApi({
      "/api/organizations": () =>
        ++reads === 1 ? { status: 500, body: { detail: "Something went wrong. Try again." } } : { body: organizations },
    });
    renderForm();
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Name")).toHaveValue("");
  });
});
