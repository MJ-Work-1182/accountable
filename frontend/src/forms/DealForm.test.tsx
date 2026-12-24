import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ContactRow, DealRow, Meta, OrganizationRow } from "../api/types";
import { DealFormBody } from "./DealForm";

const TODAY = "2026-12-22";

const meta: Meta = {
  stages: [
    { key: "new", label: "New", probability: 10 },
    { key: "qualified", label: "Qualified", probability: 25 },
    { key: "proposal", label: "Proposal", probability: 50 },
    { key: "negotiation", label: "Negotiation", probability: 75 },
    { key: "won", label: "Won", probability: 100 },
    { key: "lost", label: "Lost", probability: 0 },
  ],
  statuses: ["lead", "qualified", "customer"],
  activity_types: ["note", "call", "email"],
  today: TODAY,
};

const org = (id: number, name: string): OrganizationRow => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
});

const organizations = [org(1, "Northwind Traders"), org(2, "Cedar Valley Health")];

const contact = (id: number, name: string, organization: OrganizationRow | null): ContactRow => ({
  id,
  name,
  status: "lead",
  organization_id: organization?.id ?? null,
  organization_name: organization?.name ?? null,
  job_title: null,
  email: null,
  phone: null,
  last_activity: null,
});

const contacts = [
  contact(10, "Ana Souza", organizations[1]),
  contact(11, "Maria Lopez", organizations[0]),
  contact(12, "Owen Brady", organizations[0]),
  contact(13, "Alex Rivera", null),
];

function renderForm() {
  const onClose = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <DealFormBody
        title="Add deal"
        meta={meta}
        organizations={organizations}
        contacts={contacts}
        today={TODAY}
        onClose={onClose}
      />
    </QueryClientProvider>,
  );
  return { onClose, dialog: screen.getByRole("dialog", { name: "Add deal" }) };
}

function mockSave() {
  let resolve!: (response: Response) => void;
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
  const reply = (body: Partial<DealRow>) =>
    resolve(
      new Response(JSON.stringify({ id: 99, ...body }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
  return { fetchMock, reply };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DealForm: F7, the stage fills in probability and close date", () => {
  it("sets the usual probability as the stage changes, and it can be overtyped", async () => {
    const user = userEvent.setup();
    const { dialog } = renderForm();
    const stage = within(dialog).getByLabelText("Stage");
    const probability = within(dialog).getByLabelText("Probability (%)");
    expect(probability).toHaveValue("10");

    await user.selectOptions(stage, "proposal");
    expect(probability).toHaveValue("50");

    await user.clear(probability);
    await user.type(probability, "60");
    expect(probability).toHaveValue("60");

    await user.selectOptions(stage, "negotiation");
    expect(probability).toHaveValue("75");
  });

  it("sets 100% and today on Won, 0% and today on Lost, and both can be overtyped", async () => {
    const user = userEvent.setup();
    const { dialog } = renderForm();
    const stage = within(dialog).getByLabelText("Stage");
    const probability = within(dialog).getByLabelText("Probability (%)");
    const closeDate = within(dialog).getByLabelText("Close date");
    expect(closeDate).toHaveValue("");

    await user.selectOptions(stage, "won");
    expect(probability).toHaveValue("100");
    expect(closeDate).toHaveValue(TODAY);

    await user.selectOptions(stage, "lost");
    expect(probability).toHaveValue("0");
    expect(closeDate).toHaveValue(TODAY);

    await user.clear(closeDate);
    await user.type(closeDate, "2026-11-30");
    await user.clear(probability);
    await user.type(probability, "5");
    expect(closeDate).toHaveValue("2026-11-30");
    expect(probability).toHaveValue("5");
  });

  it("refuses a won deal closing after today (F6)", async () => {
    const user = userEvent.setup();
    const { dialog } = renderForm();
    await user.selectOptions(within(dialog).getByLabelText("Stage"), "won");
    const closeDate = within(dialog).getByLabelText("Close date");
    await user.clear(closeDate);
    await user.type(closeDate, "2027-01-15");
    await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
    expect(await within(dialog).findByText("A won or lost deal can't close after today.")).toBeInTheDocument();
  });
});

describe("DealForm: F4, organization and contact", () => {
  it("needs an organization", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const { dialog } = renderForm();
    await user.type(within(dialog).getByLabelText("Name"), "Fleet pilot");
    await user.type(within(dialog).getByLabelText("Value (USD)"), "1000");
    await user.type(within(dialog).getByLabelText("Close date"), "2027-02-01");
    await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
    expect(await within(dialog).findByText("Choose an organization.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists the organization's contacts first, but anyone can be chosen", async () => {
    const user = userEvent.setup();
    const { dialog } = renderForm();
    await user.click(within(dialog).getByLabelText("Organization"));
    await user.click(screen.getByRole("option", { name: /Northwind Traders/ }));
    expect(within(dialog).getByLabelText("Organization")).toHaveTextContent("Northwind Traders");

    await user.click(within(dialog).getByLabelText(/Main contact/));
    const groups = screen.getAllByRole("group");
    expect(
      groups.map(
        (g) =>
          g.getAttribute("aria-labelledby") && document.getElementById(g.getAttribute("aria-labelledby")!)?.textContent,
      ),
    ).toEqual(["At Northwind Traders", "Other contacts"]);
    expect(
      within(groups[0])
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Maria Lopez · Northwind Traders", "Owen Brady · Northwind Traders"]);
    await user.click(within(groups[1]).getByRole("option", { name: /Ana Souza/ }));
    expect(within(dialog).getByLabelText(/Main contact/)).toHaveTextContent("Ana Souza");
    // Choosing someone from elsewhere doesn't change the organization.
    expect(within(dialog).getByLabelText("Organization")).toHaveTextContent("Northwind Traders");
  });

  it("fills in the organization from a contact chosen first", async () => {
    const user = userEvent.setup();
    const { dialog } = renderForm();
    await user.click(within(dialog).getByLabelText(/Main contact/));
    await user.click(screen.getByRole("option", { name: /Ana Souza/ }));
    expect(within(dialog).getByLabelText("Organization")).toHaveTextContent("Cedar Valley Health");
  });
});

describe("DealForm: saving", () => {
  it("saves once on a double click", async () => {
    const user = userEvent.setup();
    const { fetchMock, reply } = mockSave();
    const { dialog, onClose } = renderForm();
    await user.type(within(dialog).getByLabelText("Name"), "Fleet pilot");
    await user.click(within(dialog).getByLabelText("Organization"));
    await user.click(screen.getByRole("option", { name: /Northwind Traders/ }));
    await user.type(within(dialog).getByLabelText("Value (USD)"), "48,000.50");
    await user.type(within(dialog).getByLabelText("Close date"), "2027-02-01");

    await user.dblClick(within(dialog).getByRole("button", { name: "Save deal" }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(within(dialog).getByRole("button", { name: "Save deal" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/deals");
    expect(JSON.parse(String(init?.body))).toEqual({
      name: "Fleet pilot",
      organization_id: 1,
      main_contact_id: null,
      stage: "new",
      value: "48000.50",
      probability: 10,
      close_date: "2027-02-01",
    });
    reply({ name: "Fleet pilot" });
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
});
