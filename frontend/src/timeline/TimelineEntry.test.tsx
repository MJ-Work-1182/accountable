import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimelineEntry as Entry } from "../api/types";
import { DeleteProvider } from "../components/ConfirmDelete";
import { FormProvider } from "../components/Forms";
import { renderWithProviders } from "../test/render";
import { activity, moment, stageChange } from "../test/timelineFixtures";
import { TimelineEntry } from "./TimelineEntry";

const TODAY = "2026-12-22";

afterEach(() => vi.restoreAllMocks());

function renderEntry(entry: Entry, { showDeal = false, onTick = vi.fn(async () => {}) } = {}) {
  renderWithProviders(
    <FormProvider>
      <DeleteProvider>
        <ol>
          <TimelineEntry entry={entry} today={TODAY} showDeal={showDeal} onTick={onTick} />
        </ol>
      </DeleteProvider>
    </FormProvider>,
  );
  return { onTick, user: userEvent.setup() };
}

describe("TimelineEntry", () => {
  it("shows what happened, its type and when", () => {
    renderEntry(activity(3, "Called Maria about the renewal"));

    expect(screen.getByText("Called Maria about the renewal")).toBeInTheDocument();
    expect(screen.getByText("Call")).toBeInTheDocument();
    expect(screen.getByText("Today 14:05")).toBeInTheDocument();
  });

  it("names the deal an entry came from on a contact's timeline only", () => {
    const entry = activity(3, "Sent the proposal", { type: "email", deal: { id: 7, name: "Northwind renewal" } });
    renderEntry(entry, { showDeal: true });

    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Northwind renewal" })).toHaveAttribute("href", "/deals/7");
  });

  it("leaves the deal out on the deal's own timeline", () => {
    renderEntry(activity(3, "Sent the proposal", { deal: { id: 7, name: "Northwind renewal" } }));

    expect(screen.queryByRole("link", { name: "Northwind renewal" })).not.toBeInTheDocument();
  });

  it("shows a stage change without edit or delete", () => {
    renderEntry(stageChange(9, "Moved from Proposal to Negotiation", { at: moment(2026, 12, 21, 16, 48) }));

    expect(screen.getByText("Stage change")).toBeInTheDocument();
    expect(screen.getByText("Yesterday 16:48")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("opens the activity in the edit form", async () => {
    const { user } = renderEntry(activity(3, "Left a voicemail", { type: "note" }));

    await user.click(screen.getByRole("button", { name: "Edit note: Left a voicemail" }));
    expect(await screen.findByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
    expect(screen.getByLabelText("What happened")).toHaveValue("Left a voicemail");
  });

  it("asks before deleting, naming the activity's type and date", async () => {
    const { user } = renderEntry(activity(3, "Left a voicemail"));

    await user.click(screen.getByRole("button", { name: "Delete call: Left a voicemail" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete activity" });
    expect(dialog).toHaveTextContent("Delete this call from 22 Dec 2026? This can't be undone.");
  });

  it("shows the tick at once while the follow-up is saved", async () => {
    let finish!: () => void;
    const onTick = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const entry = activity(3, "Chase the invoice", { follow_up_date: "2026-12-20" });
    const { user } = renderEntry(entry, { onTick });

    expect(screen.getByText("Follow up 20 Dec · Overdue")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Mark done: Chase the invoice" }));

    expect(onTick).toHaveBeenCalledWith(entry, true);
    expect(screen.getByRole("checkbox", { name: "Done: Chase the invoice" })).toBeChecked();
    expect(screen.getByText(/Follow up 20 Dec/)).toHaveTextContent("Follow up 20 Dec, done");

    // Once saved, the entry shows what the server holds again.
    finish();
    expect(await screen.findByRole("checkbox", { name: "Mark done: Chase the invoice" })).not.toBeChecked();
  });

  it("unticks a done follow-up", async () => {
    const entry = activity(3, "Chase the invoice", { follow_up_date: "2026-12-24", follow_up_done: true });
    const { user, onTick } = renderEntry(entry);

    await user.click(screen.getByRole("checkbox", { name: "Done: Chase the invoice" }));
    expect(onTick).toHaveBeenCalledWith(entry, false);
  });
});
