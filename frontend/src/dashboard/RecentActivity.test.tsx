import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../test/render";
import { activity, moment, stageChange } from "../test/timelineFixtures";
import { RecentActivity } from "./RecentActivity";

const TODAY = "2026-12-22";

const entries = [
  activity(1, "Called Maria about the renewal", { deal: { id: 7, name: "Northwind renewal" } }),
  activity(2, "Emailed the price list", {
    type: "email",
    contact: { id: 4, name: "Ana Souza" },
    at: moment(2026, 12, 22, 9, 15),
  }),
  stageChange(3, "Moved from Proposal to Negotiation", { at: moment(2026, 12, 21, 16, 48) }),
  activity(4, "Note to self", { type: "note", at: moment(2026, 12, 18, 10, 30) }),
  ...[5, 6, 7].map((id) => activity(id, `Older call ${id}`, { at: moment(2026, 12, 1, 9, 0) })),
];

describe("RecentActivity", () => {
  it("lists the newest entries, each linking to its deal or contact, with when it happened", () => {
    renderWithProviders(<RecentActivity entries={entries} today={TODAY} />);

    expect(screen.getByRole("heading", { name: "Recent activity" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Recent activity" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    expect(within(list).getByRole("link", { name: "Northwind renewal" })).toHaveAttribute("href", "/deals/7");
    expect(within(list).getByRole("link", { name: "Ana Souza" })).toHaveAttribute("href", "/contacts/4");
    expect(within(list).getByText("Today 14:05")).toBeInTheDocument();
    expect(within(list).getByText("Yesterday 16:48")).toBeInTheDocument();
    expect(within(list).getByText("18 Dec 10:30")).toBeInTheDocument();
    expect(within(list).queryByText("Older call 7")).not.toBeInTheDocument();
  });

  it("shows them all on request, and fewer again", async () => {
    const user = userEvent.setup();
    renderWithProviders(<RecentActivity entries={entries} today={TODAY} />);

    await user.click(screen.getByRole("button", { name: "Show all 7" }));
    expect(screen.getByText("Older call 7")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.queryByText("Older call 7")).not.toBeInTheDocument();
  });

  it("has no show all when everything fits", () => {
    renderWithProviders(<RecentActivity entries={entries.slice(0, 2)} today={TODAY} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says when nothing has been logged yet", () => {
    renderWithProviders(<RecentActivity entries={[]} today={TODAY} />);

    expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
