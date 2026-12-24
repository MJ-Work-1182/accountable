import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Dashboard } from "../api/types";
import { renderWithProviders } from "../test/render";
import { PipelineBand } from "./PipelineBand";

const band: Dashboard["band"] = [
  { stage: "new", value: 30000, count: 3, expected: 3000 },
  { stage: "qualified", value: 0, count: 0, expected: 0 },
  { stage: "proposal", value: 20000, count: 1, expected: 10000 },
  { stage: "negotiation", value: 50000, count: 2, expected: 37500 },
];

describe("PipelineBand", () => {
  it("totals the open pipeline and links its bar, which reads out each stage, to the Pipeline", () => {
    renderWithProviders(<PipelineBand band={band} />);

    expect(screen.getByRole("heading", { name: "Open pipeline" })).toBeInTheDocument();
    expect(screen.getByText("$100,000 across 6 deals")).toBeInTheDocument();
    const bar = screen.getByRole("link", {
      name: "Open the pipeline. New $30,000, Qualified $0, Proposal $20,000, Negotiation $50,000.",
    });
    expect(bar).toHaveAttribute("href", "/pipeline");
    // Stages with nothing in them take no room in the bar.
    expect(bar.querySelector('[title="Qualified: $0"]')).not.toBeInTheDocument();
    expect(bar.querySelector('[title="Proposal: $20,000"]')).toBeInTheDocument();
  });

  it("keys every stage with its value, count and expected revenue", () => {
    renderWithProviders(<PipelineBand band={band} />);

    expect(screen.getByText("3 deals, expected $3,000")).toBeInTheDocument();
    expect(screen.getByText("1 deal, expected $10,000")).toBeInTheDocument();
    expect(screen.getByText("0 deals, expected $0")).toBeInTheDocument();
  });

  it("says so when there are no open deals", () => {
    renderWithProviders(<PipelineBand band={band.map((b) => ({ ...b, value: 0, count: 0, expected: 0 }))} />);

    expect(screen.getByText("$0 across 0 deals")).toBeInTheDocument();
    expect(screen.getByText(/No open deals right now/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the pipeline" })).toHaveAttribute("href", "/pipeline");
  });

  it("speaks of a single open deal", () => {
    renderWithProviders(<PipelineBand band={[{ stage: "new", value: 900, count: 1, expected: 90 }]} />);

    expect(screen.getByText("$900 across 1 deal")).toBeInTheDocument();
  });
});
