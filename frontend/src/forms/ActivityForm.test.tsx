import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimelineEntry } from "../api/types";
import { toLocalInput } from "../lib/dates";
import { makeEntry } from "../test/boardAndFormFixtures";
import { mockApi, renderWithProviders } from "../test/render";
import ActivityForm from "./ActivityForm";

const AT = "2026-12-20T14:05:00.000Z";

function renderForm(entry: TimelineEntry = makeEntry({ at: AT })) {
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm entry={entry} onClose={onClose} />);
  return { onClose };
}

const sentBody = (fetchMock: ReturnType<typeof mockApi>) => {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
  return call && JSON.parse(String(call[1]?.body));
};

const typeButton = (name: string) => screen.getByRole("radio", { name });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ActivityForm", () => {
  it("starts from the activity, in local time", () => {
    renderForm(makeEntry({ at: AT, follow_up_date: "2027-01-05", follow_up_done: true }));
    expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
    expect(typeButton("Call")).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("What happened")).toHaveValue("Called about the renewal");
    expect(screen.getByLabelText("When")).toHaveValue(toLocalInput(new Date(AT)));
    expect(screen.getByLabelText(/Follow up/)).toHaveValue("2027-01-05");
    expect(screen.getByLabelText("Follow-up done")).toBeChecked();
  });

  it("starts as a note when the entry has no type", () => {
    renderForm(makeEntry({ type: null }));
    expect(typeButton("Note")).toHaveAttribute("aria-checked", "true");
  });

  it("needs a description and a time", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch");
    renderForm();
    await user.clear(screen.getByLabelText("What happened"));
    await user.clear(screen.getByLabelText("When"));
    await user.click(screen.getByRole("button", { name: "Save activity" }));

    expect(await screen.findByText("Describe what happened.")).toBeInTheDocument();
    expect(screen.getByText("Enter when it happened.")).toBeInTheDocument();
    expect(screen.getByLabelText("What happened")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves the type, the description, the time in UTC and the follow-up", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "PATCH /api/activities/7": { body: {} } });
    const { onClose } = renderForm();
    expect(screen.queryByLabelText("Follow-up done")).not.toBeInTheDocument();

    await user.click(typeButton("Email"));
    // Choosing the type that's already chosen leaves it chosen.
    await user.click(typeButton("Email"));
    expect(typeButton("Email")).toHaveAttribute("aria-checked", "true");
    const description = screen.getByLabelText("What happened");
    await user.clear(description);
    await user.type(description, "  Sent the proposal ");
    await user.type(screen.getByLabelText(/Follow up/), "2027-01-05");
    await user.click(screen.getByLabelText("Follow-up done"));
    await user.click(screen.getByRole("button", { name: "Save activity" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock)).toEqual({
      type: "email",
      description: "Sent the proposal",
      occurred_at: AT,
      follow_up_date: "2027-01-05",
      follow_up_done: true,
    });
  });

  it("drops the follow-up, done or not, when its date is cleared", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "PATCH /api/activities/7": { body: {} } });
    const { onClose } = renderForm(makeEntry({ at: AT, follow_up_date: "2027-01-05", follow_up_done: true }));
    await user.clear(screen.getByLabelText(/Follow up/));
    expect(screen.queryByLabelText("Follow-up done")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save activity" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock)).toMatchObject({ follow_up_date: null, follow_up_done: false });
  });

  it("stays open and says why when the save fails", async () => {
    const user = userEvent.setup();
    mockApi({ "PATCH /api/activities/7": { status: 404, body: { detail: "That activity no longer exists." } } });
    const { onClose } = renderForm();
    await user.click(screen.getByRole("button", { name: "Save activity" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save the activity. That activity no longer exists.",
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Cancel", async () => {
    const user = userEvent.setup();
    const { onClose } = renderForm();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
