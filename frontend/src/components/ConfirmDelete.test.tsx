import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderWithProviders } from "../test/render";
import { DeleteProvider, useDelete, type DeleteRequest } from "./ConfirmDelete";

function AskButton({ request }: { request: DeleteRequest }) {
  const { askDelete } = useDelete();
  return (
    <button type="button" onClick={() => askDelete(request)}>
      Delete it
    </button>
  );
}

async function ask(request: DeleteRequest) {
  const user = userEvent.setup();
  renderWithProviders(
    <DeleteProvider>
      <AskButton request={request} />
      <Toaster />
    </DeleteProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Delete it" }));
  return { user, dialog: screen.getByRole("alertdialog") };
}

const preview = {
  name: "Northwind Traders",
  message: "Delete Northwind Traders, its 2 contacts and 1 deal? This can't be undone.",
  can_delete: true,
  contact_count: 2,
  deal_count: 1,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ConfirmDelete (D1)", () => {
  it("checks what deleting affects, asks first, then deletes and says so", async () => {
    const fetchMock = mockApi({
      "/api/organizations/4/delete-preview": { body: preview },
      "DELETE /api/organizations/4": { status: 204, body: null },
    });
    const onDeleted = vi.fn();
    const { user, dialog } = await ask({ kind: "organization", id: 4, onDeleted });
    expect(await within(dialog).findByText(preview.message)).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Delete organization" })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));

    expect(await screen.findByText("Organization deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onDeleted).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith("/api/organizations/4", expect.objectContaining({ method: "DELETE" }));
  });

  it("offers only Close while it's still checking what deleting affects", async () => {
    let release!: () => void;
    const checked = new Promise<void>((resolve) => (release = resolve));
    const fetchMock = mockApi({ "/api/organizations/4/delete-preview": { body: preview } });
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) => {
      await checked;
      return answer(input, init);
    });
    const { dialog } = await ask({ kind: "organization", id: 4 });
    expect(dialog).toHaveTextContent("Checking what this affects…");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Delete organization" })).not.toBeInTheDocument();

    release();
    expect(await within(dialog).findByRole("button", { name: "Delete organization" })).toBeEnabled();
  });

  it("won't delete what the server says can't be", async () => {
    mockApi({
      "/api/contacts/10/delete-preview": {
        body: { name: "Maria Lopez", message: "Maria Lopez is the main contact on 2 deals.", can_delete: false },
      },
    });
    const { user, dialog } = await ask({ kind: "contact", id: 10 });
    expect(await within(dialog).findByRole("heading", { name: "This contact can't be deleted" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Delete contact" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("won't delete when the counts can't be read", async () => {
    mockApi({
      "/api/deals/5/delete-preview": { status: 500, body: { detail: "Something went wrong. Try again." } },
    });
    const { dialog } = await ask({ kind: "deal", id: 5 });
    expect(
      await within(dialog).findByText(
        "Couldn't check what deleting this deal would affect, so it can't be deleted right now. Try again in a moment.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "This deal can't be deleted" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Delete deal" })).not.toBeInTheDocument();
  });

  it("stays open and says why when the delete fails, and can be tried again", async () => {
    let attempts = 0;
    mockApi({
      "/api/deals/5/delete-preview": {
        body: { name: "Fleet pilot", message: "Delete Fleet pilot? This can't be undone." },
      },
      "DELETE /api/deals/5": () =>
        ++attempts === 1
          ? { status: 409, body: { detail: "Fleet pilot was changed elsewhere." } }
          : { status: 204, body: null },
    });
    const { user, dialog } = await ask({ kind: "deal", id: 5 });
    await user.click(await within(dialog).findByRole("button", { name: "Delete deal" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Fleet pilot was changed elsewhere.");
    expect(within(dialog).getByRole("button", { name: "Delete deal" })).toBeEnabled();

    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await screen.findByText("Deal deleted.")).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it("asks about an activity with the message it's given, without a preview", async () => {
    const fetchMock = mockApi({ "DELETE /api/activities/7": { status: 204, body: null } });
    const { user, dialog } = await ask({
      kind: "activity",
      id: 7,
      message: "Delete this call from 20 Dec 2026? This can't be undone.",
    });
    expect(dialog).toHaveTextContent("Delete this call from 20 Dec 2026? This can't be undone.");
    await user.click(within(dialog).getByRole("button", { name: "Delete activity" }));
    expect(await screen.findByText("Activity deleted.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("closes on Cancel without deleting", async () => {
    const fetchMock = mockApi({ "/api/organizations/4/delete-preview": { body: preview } });
    const { user, dialog } = await ask({ kind: "organization", id: 4 });
    await user.click(await within(dialog).findByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
