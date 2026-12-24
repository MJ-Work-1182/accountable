import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeOrganization } from "../test/boardAndFormFixtures";
import { mockApi, renderWithProviders } from "../test/render";
import OrganizationForm, { normalizeWebsite } from "./OrganizationForm";

const northwind = makeOrganization(4, "Northwind Traders", {
  website: "https://northwind.example",
  industry: "Logistics",
  notes: "Met at the expo",
});

function renderForm(id?: number) {
  const onClose = vi.fn();
  renderWithProviders(<OrganizationForm id={id} onClose={onClose} />);
  return { onClose };
}

const sentBody = (fetchMock: ReturnType<typeof mockApi>, method: string) => {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === method);
  return call && JSON.parse(String(call[1]?.body));
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("normalizeWebsite (F5)", () => {
  it("adds https:// when it's left off, and keeps http and https addresses", () => {
    expect(normalizeWebsite("northwind.example")).toBe("https://northwind.example");
    expect(normalizeWebsite(" http://northwind.example/about ")).toBe("http://northwind.example/about");
    expect(normalizeWebsite("localhost:8000")).toBe("https://localhost:8000");
    expect(normalizeWebsite("  ")).toBe("");
  });

  it("refuses other schemes, spaces and addresses that can't be parsed", () => {
    expect(normalizeWebsite("ftp://northwind.example")).toBeNull();
    expect(normalizeWebsite("mailto:maria@example.com")).toBeNull();
    expect(normalizeWebsite("north wind.example")).toBeNull();
    expect(normalizeWebsite("https://")).toBeNull();
    expect(normalizeWebsite("https://[bad")).toBeNull();
  });
});

describe("OrganizationForm: adding", () => {
  it("says what's missing or wrong, under the field, and sends nothing", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "/api/organizations/industries": { body: [] } });
    renderForm();
    const dialog = screen.getByRole("dialog", { name: "Add organization" });
    await user.type(within(dialog).getByLabelText(/Website/), "ftp://northwind.example");
    await user.click(within(dialog).getByRole("button", { name: "Save organization" }));

    expect(await within(dialog).findByText("Enter a name.")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter a web address starting with http:// or https://.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Name")).toHaveFocus();
    expect(within(dialog).getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalledWith("/api/organizations", expect.anything());
  });

  it("offers the industries already used and saves what was typed, tidied", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations/industries": { body: ["Healthcare", "Logistics"] },
      "POST /api/organizations": { status: 201, body: northwind },
    });
    const { onClose } = renderForm();
    const dialog = screen.getByRole("dialog", { name: "Add organization" });
    await user.type(within(dialog).getByLabelText("Name"), "  Northwind Traders ");
    await user.type(within(dialog).getByLabelText(/Website/), "northwind.example");
    await user.type(within(dialog).getByLabelText(/Industry/), "Logistics");
    await user.type(within(dialog).getByLabelText(/Notes/), "Met at the expo");
    expect([...document.querySelectorAll("datalist option")].map((option) => option.getAttribute("value"))).toEqual([
      "Healthcare",
      "Logistics",
    ]);

    await user.click(within(dialog).getByRole("button", { name: "Save organization" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "POST")).toEqual({
      name: "Northwind Traders",
      website: "https://northwind.example",
      industry: "Logistics",
      notes: "Met at the expo",
    });
  });

  it("sends blank optional fields as empty", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations/industries": { body: [] },
      "POST /api/organizations": { status: 201, body: northwind },
    });
    const { onClose } = renderForm();
    await user.type(screen.getByLabelText("Name"), "Northwind Traders");
    await user.click(screen.getByRole("button", { name: "Save organization" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "POST")).toEqual({
      name: "Northwind Traders",
      website: null,
      industry: null,
      notes: null,
    });
  });

  it("closes on Cancel and on the close button", async () => {
    const user = userEvent.setup();
    mockApi({ "/api/organizations/industries": { body: [] } });
    const { onClose } = renderForm();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("OrganizationForm: a failed save keeps what was typed and says why (F2, F10)", () => {
  async function trySave(reply: Parameters<typeof mockApi>[0][string]) {
    const user = userEvent.setup();
    mockApi({ "/api/organizations/industries": { body: [] }, "POST /api/organizations": reply });
    const { onClose } = renderForm();
    await user.type(screen.getByLabelText("Name"), "Northwind Traders");
    await user.click(screen.getByRole("button", { name: "Save organization" }));
    return { onClose };
  }

  it("puts the server's field errors under their fields and focuses the first", async () => {
    const { onClose } = await trySave({
      status: 422,
      body: {
        detail: "Check the highlighted fields.",
        fields: { name: "That name is too long.", website: "That address doesn't look right." },
      },
    });
    expect(await screen.findByText("That name is too long.")).toBeInTheDocument();
    expect(screen.getByText("That address doesn't look right.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(screen.getByLabelText("Name")).toHaveValue("Northwind Traders");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows the server's reason for a refusal", async () => {
    await trySave({ status: 409, body: { detail: "That organization was changed elsewhere." } });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save the organization. That organization was changed elsewhere.",
    );
  });

  it("asks to try again after an unexpected error", async () => {
    await trySave({ status: 500, body: { detail: "Something went wrong. Try again." } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the organization. Try again.");
    expect(screen.getByRole("button", { name: "Save organization" })).toBeEnabled();
  });

  it("says the backend can't be reached when the request doesn't get through", async () => {
    await trySave(() => {
      throw new TypeError("Failed to fetch");
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save the organization. Can't reach Accountable. Check that it's still running.",
    );
  });
});

describe("OrganizationForm: editing", () => {
  it("starts from the saved organization and saves changes to it", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/organizations/industries": { body: ["Logistics"] },
      "/api/organizations/4": { body: { ...northwind, contacts: [], deals: [] } },
      "PATCH /api/organizations/4": { body: northwind },
    });
    const { onClose } = renderForm(4);
    expect(within(screen.getByRole("dialog", { name: "Edit organization" })).getByText("Loading…")).toBeInTheDocument();

    const name = await screen.findByLabelText("Name");
    const dialog = screen.getByRole("dialog", { name: "Edit organization" });
    expect(name).toHaveValue("Northwind Traders");
    expect(within(dialog).getByLabelText(/Website/)).toHaveValue("https://northwind.example");
    expect(within(dialog).getByLabelText(/Industry/)).toHaveValue("Logistics");
    expect(within(dialog).getByLabelText(/Notes/)).toHaveValue("Met at the expo");

    await user.clear(name);
    await user.type(name, "Northwind Group");
    await user.click(within(dialog).getByRole("button", { name: "Save organization" }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "PATCH")).toMatchObject({ name: "Northwind Group", industry: "Logistics" });
  });

  it("says when the organization can't be read, and tries again", async () => {
    const user = userEvent.setup();
    let reads = 0;
    mockApi({
      "/api/organizations/industries": { body: [] },
      "/api/organizations/4": () =>
        ++reads === 1
          ? { status: 500, body: { detail: "Something went wrong. Try again." } }
          : { body: { ...northwind, contacts: [], deals: [] } },
    });
    renderForm(4);
    expect(await screen.findByText("Couldn't load this organization. Try again.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Name")).toHaveValue("Northwind Traders");
  });
});
