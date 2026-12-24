import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyFunnel, funnel, giveElementsWidth } from "../test/dashboardFixtures";
import { SalesFunnel } from "./SalesFunnel";

afterEach(() => vi.restoreAllMocks());

function chart() {
  return screen.getByRole("img", { name: /^Sales funnel/ });
}

/** The bar drawn for a stage, found by the name written on it. */
function bar(stage: string) {
  const label = screen.getAllByText(stage).find((element) => element.closest("svg"));
  return label!.closest("g")!;
}

describe("SalesFunnel", () => {
  it("leads with the win rate and reads out every stage and step", () => {
    giveElementsWidth(600);
    render(<SalesFunnel funnel={funnel} />);

    expect(screen.getByRole("heading", { name: "Sales funnel" })).toBeInTheDocument();
    expect(screen.getByText("12%")).toBeInTheDocument();
    expect(screen.getByText("of the value that entered New was won")).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(
      "Sales funnel for deals created in the last 12 months: New $100,000, Qualified $60,000, " +
        "Proposal $30,000, Negotiation $20,000, Won $12,000. 60% reach Qualified, 50% reach Proposal, " +
        "67% reach Negotiation, 60% reach Won. The weakest step is 50% reach Proposal. " +
        "12% of the value that entered New was won.",
    );
  });

  it("draws each stage with the value kept and dropped at each step, flagging the weakest", () => {
    giveElementsWidth(600);
    render(<SalesFunnel funnel={funnel} />);

    const drawing = chart();
    expect(drawing.querySelector("svg")).toHaveAttribute("width", "600");
    expect(drawing).toHaveTextContent("$60,000");
    expect(drawing).toHaveTextContent("60% reach Qualified");
    expect(drawing).toHaveTextContent("−$30k, weakest step");
    expect(drawing).toHaveTextContent("−$40k");
  });

  it("shows a stage's value and its share of New on hover", () => {
    giveElementsWidth(600);
    render(<SalesFunnel funnel={funnel} />);

    fireEvent.mouseEnter(bar("Qualified"));
    const tip = screen.getAllByText("Qualified").find((element) => element.tagName === "STRONG")!;
    expect(tip.parentElement).toHaveTextContent("Qualified$60,000, 60% of New");

    fireEvent.mouseLeave(bar("Qualified"));
    expect(screen.getAllByText("Qualified").some((element) => element.tagName === "STRONG")).toBe(false);
  });

  it("leaves out the weakest step and win rate when there are none", () => {
    giveElementsWidth(600);
    render(<SalesFunnel funnel={{ ...funnel, weakest: null, win_rate: null }} />);

    expect(chart()).toHaveAccessibleName(expect.stringMatching(/60% reach Won\.$/));
    expect(chart()).not.toHaveTextContent("weakest step");
  });

  it("waits for a width before drawing", () => {
    render(<SalesFunnel funnel={funnel} />);

    expect(chart().querySelector("svg")).not.toBeInTheDocument();
  });

  it("says so when no deals were created", () => {
    render(<SalesFunnel funnel={emptyFunnel} />);

    expect(screen.getByText("Deals will show here once you've added some.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
