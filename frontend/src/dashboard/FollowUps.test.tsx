import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { FollowUp } from "../api/types";
import { followUp } from "../test/dashboardFixtures";
import { renderWithProviders } from "../test/render";
import { FollowUps } from "./FollowUps";

const TODAY = "2026-12-22";

const overdue = [
  followUp(1, "Call Maria about the renewal", "2026-12-10", { deal: { id: 7, name: "Northwind renewal" } }),
  followUp(2, "Send the proposal", "2026-12-12", { contact: { id: 4, name: "Ana Souza" } }),
  followUp(3, "Chase the invoice", "2026-12-15"),
  followUp(4, "Book a demo", "2026-12-18"),
  followUp(5, "Check in with Owen", "2026-12-20"),
];
const upcoming = [followUp(6, "Prepare the quote", "2026-12-24")];
const later = [followUp(7, "Plan next year", "2027-01-09")];

function renderFollowUps(groups: { overdue: FollowUp[]; upcoming: FollowUp[]; later: FollowUp[] }) {
  const onTick = vi.fn();
  renderWithProviders(<FollowUps groups={groups} today={TODAY} onTick={onTick} />);
  return { onTick, user: userEvent.setup() };
}

describe("FollowUps", () => {
  it("lists the first overdue follow-ups, counting the whole group, and links each to its record", () => {
    renderFollowUps({ overdue, upcoming, later });

    const list = screen.getByRole("list", { name: "Overdue" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("Overdue").nextElementSibling).toHaveTextContent("5");
    expect(within(list).getByRole("link", { name: "Northwind renewal" })).toHaveAttribute("href", "/deals/7");
    expect(within(list).getByRole("link", { name: "Ana Souza" })).toHaveAttribute("href", "/contacts/4");
    expect(within(list).getByText("10 Dec")).toBeInTheDocument();
    expect(screen.queryByText("No follow-ups due.")).not.toBeInTheDocument();
  });

  it("shows the rest of a group on request, and folds it again", async () => {
    const { user } = renderFollowUps({ overdue, upcoming, later });

    const more = screen.getByRole("button", { name: "Show 1 more overdue" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await user.click(more);
    expect(within(screen.getByRole("list", { name: "Overdue" })).getAllByRole("listitem")).toHaveLength(5);

    const fewer = screen.getByRole("button", { name: "Show fewer overdue" });
    expect(fewer).toHaveAttribute("aria-expanded", "true");
    await user.click(fewer);
    expect(within(screen.getByRole("list", { name: "Overdue" })).getAllByRole("listitem")).toHaveLength(4);
  });

  it("lists the next 7 days without a show more when they all fit", () => {
    renderFollowUps({ overdue, upcoming, later });

    const list = screen.getByRole("list", { name: "Next 7 days" });
    expect(within(list).getByText("Prepare the quote")).toBeInTheDocument();
    expect(within(list).getByText("24 Dec")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /more next 7 days/ })).not.toBeInTheDocument();
  });

  it("keeps later follow-ups folded until asked", async () => {
    const { user } = renderFollowUps({ overdue, upcoming, later });

    const toggle = screen.getByRole("button", { name: "Later (1)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Plan next year")).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("list", { name: "Later" });
    expect(within(list).getByText("Plan next year")).toBeInTheDocument();
    expect(within(list).getByText("9 Jan 2027")).toBeInTheDocument();

    await user.click(toggle);
    expect(screen.queryByText("Plan next year")).not.toBeInTheDocument();
  });

  it("marks a follow-up done when its box is ticked", async () => {
    const { user, onTick } = renderFollowUps({ overdue, upcoming, later });

    await user.click(screen.getByRole("checkbox", { name: "Mark done: Prepare the quote" }));
    expect(onTick).toHaveBeenCalledWith(upcoming[0]);
  });

  it("says when nothing is due, while still offering later ones", () => {
    renderFollowUps({ overdue: [], upcoming: [], later });

    expect(screen.getByText("No follow-ups due.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Overdue" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Later (1)" })).toBeInTheDocument();
  });

  it("shows nothing but the empty note when there are no follow-ups at all", () => {
    renderFollowUps({ overdue: [], upcoming: [], later: [] });

    expect(screen.getByText("No follow-ups due.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
