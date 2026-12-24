import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeEntry, makeOrganization, meta } from "../test/boardAndFormFixtures";
import { mockApi, renderWithProviders } from "../test/render";
import { FormProvider, useForms, type FormRequest } from "./Forms";

const REQUESTS: Record<string, FormRequest> = {
  "New organization": { kind: "organization" },
  "New contact": { kind: "contact", defaults: { organization_id: 1 } },
  "New deal": { kind: "deal", defaults: { stage: "qualified" } },
  "Edit activity": { kind: "activity", entry: makeEntry() },
};

function Opener() {
  const { openForm } = useForms();
  return (
    <>
      {Object.entries(REQUESTS).map(([label, request]) => (
        <button key={label} type="button" onClick={() => openForm(request)}>
          {label}
        </button>
      ))}
    </>
  );
}

function renderForms() {
  mockApi({
    "/api/meta": { body: meta },
    "/api/organizations": { body: [makeOrganization(1, "Northwind Traders")] },
    "/api/organizations/industries": { body: [] },
    "/api/contacts": { body: [] },
  });
  renderWithProviders(
    <FormProvider>
      <Opener />
    </FormProvider>,
  );
  return userEvent.setup();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FormProvider (F1)", () => {
  it("opens the form asked for, with what the caller already knows", async () => {
    const user = renderForms();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New organization" }));
    expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New contact" }));
    await screen.findByLabelText("Name");
    expect(screen.getByLabelText(/Organization/)).toHaveTextContent("Northwind Traders");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "New deal" }));
    expect(await screen.findByLabelText("Stage")).toHaveValue("qualified");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit activity" }));
    const dialog = screen.getByRole("dialog", { name: "Edit activity" });
    expect(within(dialog).getByLabelText("What happened")).toHaveValue("Called about the renewal");
  });
});
