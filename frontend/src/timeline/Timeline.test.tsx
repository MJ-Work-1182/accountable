import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast, Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Timeline as TimelineData } from "../api/types";
import { DeleteProvider } from "../components/ConfirmDelete";
import { FormProvider } from "../components/Forms";
import { mockApi, renderWithProviders } from "../test/render";
import { activity, stageChange, timeline } from "../test/timelineFixtures";
import { Timeline } from "./Timeline";

afterEach(() => {
  vi.restoreAllMocks();
  // Toasts outlive the Toaster that showed them, so clear them for the next test.
  toast.dismiss();
});

function renderTimeline(kind: "contact" | "deal" = "deal", id = 3) {
  renderWithProviders(
    <FormProvider>
      <DeleteProvider>
        <Timeline kind={kind} id={id} />
        <Toaster />
      </DeleteProvider>
    </FormProvider>,
  );
  return userEvent.setup();
}

const entries = [
  activity(3, "Chase the invoice", { follow_up_date: "2026-12-20" }),
  // A stage change can share an id with an activity; ticking the activity leaves it alone.
  stageChange(3, "Moved from Proposal to Negotiation"),
  activity(5, "Sent the proposal", { type: "email", deal: { id: 7, name: "Northwind renewal" } }),
];

function entryNamed(description: string) {
  return screen.getByText(description).closest("li")!;
}

describe("Timeline", () => {
  it("shows the Log activity form and the entries, newest first", async () => {
    mockApi({ "/api/deals/3/timeline?limit=50": { body: timeline(entries) } });
    renderTimeline();

    expect(screen.getByRole("heading", { name: "Timeline" })).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Log activity" })).toBeInTheDocument();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    const list = await screen.findByRole("list");
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.querySelector("p")?.textContent),
    ).toEqual(["Chase the invoice", "Moved from Proposal to Negotiation", "Sent the proposal"]);
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    // On a deal's own timeline, entries don't name the deal.
    expect(screen.queryByRole("link", { name: "Northwind renewal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("names the deal each entry came from on a contact's timeline", async () => {
    mockApi({ "/api/contacts/12/timeline?limit=50": { body: timeline(entries) } });
    renderTimeline("contact", 12);

    expect(await screen.findByRole("link", { name: "Northwind renewal" })).toHaveAttribute("href", "/deals/7");
  });

  it("says when nothing has been logged yet", async () => {
    mockApi({ "/api/deals/3/timeline?limit=50": { body: timeline([]) } });
    renderTimeline();

    expect(await screen.findByText("Nothing logged yet.")).toBeInTheDocument();
  });

  it("loads 50 more entries at a time", async () => {
    const more = activity(60, "An older call");
    mockApi({
      "/api/deals/3/timeline?limit=50": { body: timeline(entries, true) },
      "/api/deals/3/timeline?limit=100": { body: timeline([...entries, more]) },
    });
    const user = renderTimeline();

    await user.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByText("An older call")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("says when the timeline couldn't load, and tries again on request", async () => {
    let fail = true;
    mockApi({
      "/api/deals/3/timeline?limit=50": () =>
        fail ? { status: 500, body: { detail: "Something went wrong." } } : { body: timeline(entries) },
    });
    const user = renderTimeline();

    expect(await screen.findByText("Couldn't load the timeline. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Chase the invoice")).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load the timeline. Try again.")).not.toBeInTheDocument();
  });

  it("ticks a follow-up done and saves it", async () => {
    let saved: TimelineData = timeline(entries);
    const fetch = mockApi({
      "/api/deals/3/timeline?limit=50": () => ({ body: saved }),
      "PATCH /api/activities/3": (init) => {
        const done = JSON.parse(String(init?.body)).follow_up_done as boolean;
        saved = timeline(
          entries.map((e) => (e.kind === "activity" && e.id === 3 ? { ...e, follow_up_done: done } : e)),
        );
        return { body: {} };
      },
    });
    const user = renderTimeline();

    await user.click(await screen.findByRole("checkbox", { name: "Mark done: Chase the invoice" }));

    expect(await screen.findByRole("checkbox", { name: "Done: Chase the invoice" })).toBeChecked();
    expect(fetch).toHaveBeenCalledWith("/api/activities/3", expect.objectContaining({ method: "PATCH" }));
    expect(within(entryNamed("Moved from Proposal to Negotiation")).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("puts the tick back and says so when the save fails", async () => {
    mockApi({
      "/api/deals/3/timeline?limit=50": { body: timeline(entries) },
      "PATCH /api/activities/3": { status: 500, body: { detail: "Something went wrong." } },
    });
    const user = renderTimeline();

    await user.click(await screen.findByRole("checkbox", { name: "Mark done: Chase the invoice" }));

    expect(await screen.findByText("Couldn't update the follow-up. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Mark done: Chase the invoice" })).not.toBeChecked();
  });
});
