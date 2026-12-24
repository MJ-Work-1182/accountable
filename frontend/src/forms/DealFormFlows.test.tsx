import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Stage } from "../api/types";
import { readToday } from "../lib/useToday";
import { makeContact, makeDeal, makeOrganization, meta } from "../test/boardAndFormFixtures";
import { mockApi, renderWithProviders } from "../test/render";
import DealForm from "./DealForm";

const northwind = makeOrganization(1, "Northwind Traders");
const cedar = makeOrganization(2, "Cedar Valley Health");
const maria = makeContact(11, "Maria Lopez", northwind);
const alex = makeContact(13, "Alex Rivera", null);
const fleet = makeDeal(5, "Fleet pilot", {
  stage: "proposal",
  probability: 60,
  value: 48000.5,
  main_contact_id: 11,
  main_contact_name: "Maria Lopez",
});

const lists = {
  "/api/meta": { body: meta },
  "/api/organizations": { body: [northwind, cedar] },
  "/api/contacts": { body: [maria, alex] },
};

type Props = { id?: number; defaults?: { stage?: Stage; organization_id?: number; main_contact_id?: number } };

function renderForm(props: Props = {}) {
  const onClose = vi.fn();
  renderWithProviders(<DealForm {...props} onClose={onClose} />);
  return { onClose };
}

const sentBody = (fetchMock: ReturnType<typeof mockApi>, method: string, url: string) => {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && init?.method === method);
  return call && JSON.parse(String(call[1]?.body));
};

const field = (label: string | RegExp) => screen.getByLabelText(label);
const save = () => screen.getByRole("button", { name: "Save deal" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DealForm: opening", () => {
  it("fills in what the Add button already knows", async () => {
    mockApi(lists);
    renderForm({ defaults: { stage: "won", organization_id: 1, main_contact_id: 11 } });
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByLabelText("Stage")).toHaveValue("won");
    expect(field("Probability (%)")).toHaveValue("100");
    expect(field("Close date")).toHaveValue(readToday());
    expect(field("Organization")).toHaveTextContent("Northwind Traders");
    expect(field(/Main contact/)).toHaveTextContent("Maria Lopez");
  });

  it("starts from the saved deal and saves changes to it", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ ...lists, "/api/deals/5": { body: fleet }, "PATCH /api/deals/5": { body: fleet } });
    const { onClose } = renderForm({ id: 5 });
    const name = await screen.findByLabelText("Name");
    expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
    expect(name).toHaveValue("Fleet pilot");
    expect(field("Stage")).toHaveValue("proposal");
    expect(field("Value (USD)")).toHaveValue("48000.50");
    expect(field("Probability (%)")).toHaveValue("60");
    expect(field("Close date")).toHaveValue("2027-02-01");
    expect(field(/Main contact/)).toHaveTextContent("Maria Lopez");

    await user.clear(name);
    await user.type(name, "Fleet rollout");
    await user.click(save());
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "PATCH", "/api/deals/5")).toEqual({
      name: "Fleet rollout",
      organization_id: 1,
      main_contact_id: 11,
      stage: "proposal",
      value: "48000.50",
      probability: 60,
      close_date: "2027-02-01",
    });
  });

  it("says when what it needs can't be read, and retries only what failed (F11)", async () => {
    const user = userEvent.setup();
    let reads = 0;
    const fetchMock = mockApi({
      ...lists,
      "/api/contacts": () =>
        ++reads === 1 ? { status: 500, body: { detail: "Something went wrong. Try again." } } : { body: [maria, alex] },
    });
    renderForm();
    expect(await screen.findByText("Couldn't load what this form needs. Try again.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Organization")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Organization")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/meta")).toHaveLength(1);
  });
});

describe("DealForm: checks before saving (F5, F6)", () => {
  async function fillAndSave(values: { value?: string; probability?: string; close?: string }) {
    const user = userEvent.setup();
    const fetchMock = mockApi(lists);
    renderForm({ defaults: { organization_id: 1 } });
    await user.type(await screen.findByLabelText("Name"), "Fleet pilot");
    if (values.value !== undefined) await user.type(field("Value (USD)"), values.value);
    if (values.probability !== undefined) {
      await user.clear(field("Probability (%)"));
      await user.type(field("Probability (%)"), values.probability);
    }
    if (values.close !== undefined) await user.type(field("Close date"), values.close);
    await user.click(save());
    return { user, fetchMock };
  }

  it("refuses more than two decimal places", async () => {
    await fillAndSave({ value: "100.505", close: "2027-02-01" });
    expect(await screen.findByText("Enter the value with no more than two decimal places.")).toBeInTheDocument();
  });

  it("refuses a value that isn't an amount of $0 or more, and asks for a close date", async () => {
    const { fetchMock } = await fillAndSave({ value: "-5" });
    expect(await screen.findByText("Enter a value of $0 or more.")).toBeInTheDocument();
    expect(screen.getByText("Choose a close date.")).toBeInTheDocument();
    expect(field("Value (USD)")).toHaveFocus();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("refuses a probability over 100 or not a whole number", async () => {
    const { user } = await fillAndSave({ value: "100", probability: "150", close: "2027-02-01" });
    expect(await screen.findByText("Enter a whole number from 0 to 100.")).toBeInTheDocument();
    await user.clear(field("Probability (%)"));
    await user.type(field("Probability (%)"), "2.5");
    await user.click(save());
    expect(await screen.findByText("Enter a whole number from 0 to 100.")).toBeInTheDocument();
  });

  it("checks the new values again as the stage changes after a failed save", async () => {
    const { user } = await fillAndSave({ value: "100", probability: "150" });
    expect(await screen.findByText("Enter a whole number from 0 to 100.")).toBeInTheDocument();
    await user.selectOptions(field("Stage"), "lost");
    await vi.waitFor(() => expect(screen.queryByText("Enter a whole number from 0 to 100.")).not.toBeInTheDocument());
    expect(screen.queryByText("Choose a close date.")).not.toBeInTheDocument();
  });

  it("fills in the organization from a contact chosen after a failed save", async () => {
    const user = userEvent.setup();
    mockApi(lists);
    renderForm();
    await user.click(await screen.findByRole("button", { name: "Save deal" }));
    expect(await screen.findByText("Choose an organization.")).toBeInTheDocument();
    expect(field("Organization")).toHaveAttribute("aria-invalid", "true");

    await user.click(field(/Main contact/));
    await user.click(screen.getByRole("option", { name: /Maria Lopez/ }));
    expect(field("Organization")).toHaveTextContent("Northwind Traders");
    await vi.waitFor(() => expect(screen.queryByText("Choose an organization.")).not.toBeInTheDocument());

    // A contact with no organization leaves it as it is.
    await user.click(field(/Main contact/));
    await user.click(screen.getByRole("option", { name: /Alex Rivera/ }));
    expect(field("Organization")).toHaveTextContent("Northwind Traders");
  });
});

describe("DealForm: saving", () => {
  it("adds a new organization from the picker and selects it (F3)", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      ...lists,
      "/api/organizations/industries": { body: [] },
      "POST /api/organizations": { status: 201, body: makeOrganization(9, "Zeta Labs") },
      "POST /api/deals": { status: 201, body: fleet },
    });
    const { onClose } = renderForm();
    await user.type(await screen.findByLabelText("Name"), "Fleet pilot");
    await user.click(field("Organization"));
    await user.type(screen.getByLabelText("Search organizations"), "Zeta Labs");
    await user.click(screen.getByRole("option", { name: 'Add "Zeta Labs"' }));
    const small = await screen.findByRole("dialog", { name: "Add organization" });
    await user.click(within(small).getByRole("button", { name: "Save organization" }));
    await vi.waitFor(() => expect(field("Organization")).toHaveTextContent("Zeta Labs"));
    expect(onClose).not.toHaveBeenCalled();

    await user.click(field(/Main contact/));
    // Zeta Labs has no contacts yet, so everyone is listed as someone else's.
    expect(screen.getByText("Other contacts")).toBeInTheDocument();
    expect(screen.queryByText("At Zeta Labs")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.type(field("Value (USD)"), "1000");
    await user.type(field("Close date"), "2027-02-01");
    await user.click(save());
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, "POST", "/api/deals")).toMatchObject({ organization_id: 9, value: "1000" });
  });

  it("puts the server's field errors under their fields", async () => {
    const user = userEvent.setup();
    mockApi({
      ...lists,
      "POST /api/deals": {
        status: 422,
        body: { detail: "Check the highlighted fields.", fields: { close_date: "Choose a close date after 2000." } },
      },
    });
    const { onClose } = renderForm({ defaults: { organization_id: 2 } });
    await user.type(await screen.findByLabelText("Name"), "Clinic renewal");
    await user.type(field("Value (USD)"), "0");
    await user.type(field("Close date"), "1999-01-01");
    await user.click(save());
    expect(await screen.findByText("Choose a close date after 2000.")).toBeInTheDocument();
    expect(field("Close date")).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });
});
