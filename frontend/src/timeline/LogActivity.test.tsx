import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast, Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderWithProviders } from "../test/render";
import { LogActivity } from "./LogActivity";

afterEach(() => {
  vi.restoreAllMocks();
  // Toasts outlive the Toaster that showed them, so clear them for the next test.
  toast.dismiss();
});

function renderLog(kind: "contact" | "deal" = "deal", id = 3) {
  renderWithProviders(
    <>
      <LogActivity kind={kind} id={id} />
      <Toaster />
    </>,
  );
  return userEvent.setup();
}

const sentBody = (fetch: ReturnType<typeof mockApi>) => JSON.parse(String(fetch.mock.calls[0][1]?.body));

describe("LogActivity", () => {
  it("asks what happened before logging anything", async () => {
    const fetch = mockApi({});
    const user = renderLog();

    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Describe what happened.")).toBeInTheDocument();
    expect(screen.getByLabelText("What happened?")).toHaveAttribute("aria-invalid", "true");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("logs the activity against the deal, then clears the form but keeps the type", async () => {
    const fetch = mockApi({ "POST /api/activities": { status: 201, body: { id: 40 } } });
    const user = renderLog("deal", 3);

    await user.click(screen.getByRole("radio", { name: "Call" }));
    await user.type(screen.getByLabelText("What happened?"), "  Called Maria about the renewal ");
    fireEvent.change(screen.getByLabelText(/Follow up/), { target: { value: "2026-12-29" } });
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    expect(await screen.findByText("Activity logged.")).toBeInTheDocument();
    expect(sentBody(fetch)).toMatchObject({
      type: "call",
      description: "Called Maria about the renewal",
      follow_up_date: "2026-12-29",
      follow_up_done: false,
      deal_id: 3,
    });
    expect(screen.getByLabelText("What happened?")).toHaveValue("");
    expect(screen.getByLabelText(/Follow up/)).toHaveValue("");
    expect(screen.getByRole("radio", { name: "Call" })).toBeChecked();
  });

  it("logs against a contact on a contact's timeline", async () => {
    const fetch = mockApi({ "POST /api/activities": { status: 201, body: { id: 41 } } });
    const user = renderLog("contact", 12);

    await user.type(screen.getByLabelText("What happened?"), "Met for coffee");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    await screen.findByText("Activity logged.");
    expect(sentBody(fetch)).toMatchObject({ type: "note", contact_id: 12, follow_up_date: null });
  });

  it("can't be sent twice while it's saving", async () => {
    let answer!: (response: Response) => void;
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => new Promise<Response>((resolve) => (answer = resolve)));
    const user = renderLog();

    await user.type(screen.getByLabelText("What happened?"), "Sent the contract");
    const form = screen.getByRole("form", { name: "Log activity" });
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(screen.getByRole("button", { name: "Log activity" })).toBeDisabled());
    expect(fetch).toHaveBeenCalledTimes(1);

    answer(new Response(JSON.stringify({ id: 42 }), { status: 201, headers: { "Content-Type": "application/json" } }));
    expect(await screen.findByText("Activity logged.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log activity" })).toBeEnabled();
  });

  it("puts the server's field messages on the fields", async () => {
    mockApi({
      "POST /api/activities": {
        status: 422,
        body: { detail: "Check the highlighted fields.", fields: { description: "Keep it under 2,000 characters." } },
      },
    });
    const user = renderLog();

    await user.type(screen.getByLabelText("What happened?"), "A very long note");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    expect(await screen.findByText("Keep it under 2,000 characters.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("What happened?")).toHaveValue("A very long note");
  });

  it("says why logging failed, keeping what was typed", async () => {
    mockApi({ "POST /api/activities": { status: 404, body: { detail: "That deal no longer exists." } } });
    const user = renderLog();

    await user.type(screen.getByLabelText("What happened?"), "Called about the renewal");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't log the activity. That deal no longer exists.",
    );
    expect(screen.getByLabelText("What happened?")).toHaveValue("Called about the renewal");
  });

  it("asks to try again when the backend can't be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const user = renderLog();

    await user.type(screen.getByLabelText("What happened?"), "Called about the renewal");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't log the activity. Try again.");
  });
});
