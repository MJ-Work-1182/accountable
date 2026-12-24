import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Dashboard } from "../api/types";
import { renderWithProviders } from "../test/render";
import { Figures } from "./Figures";

const figures: Dashboard["figures"] = {
  revenue_won: { value: 184000, this_month: 12500.5 },
  deals_won: { count: 14, this_month: 2 },
  open_pipeline: { value: 96000, count: 7 },
  expected: { value: 41250, share: 43 },
};

describe("Figures", () => {
  it("shows the four headline figures, each linking to its detail", () => {
    renderWithProviders(<Figures figures={figures} />);

    const revenue = screen.getByRole("link", { name: /Revenue won, last 12 months/ });
    expect(revenue).toHaveTextContent("$184,000This month $12,500.50");
    expect(revenue).toHaveAttribute("href", "/deals?sort=-close_date");

    const won = screen.getByRole("link", { name: /Deals won, last 12 months/ });
    expect(won).toHaveTextContent("14This month 2");
    expect(won).toHaveAttribute("href", "/deals?sort=-close_date");

    const pipeline = screen.getByRole("link", { name: /Open pipeline/ });
    expect(pipeline).toHaveTextContent("$96,0007 open deals");
    expect(pipeline).toHaveAttribute("href", "/pipeline");

    const expected = screen.getByRole("link", { name: /Expected revenue/ });
    expect(expected).toHaveTextContent("$41,25043% of the open pipeline");
    expect(expected).toHaveAttribute("href", "/pipeline");
  });

  it("speaks of one open deal, and of no open deals yet", () => {
    renderWithProviders(
      <Figures
        figures={{ ...figures, open_pipeline: { value: 5000, count: 1 }, expected: { value: 0, share: null } }}
      />,
    );

    expect(screen.getByRole("link", { name: /Open pipeline/ })).toHaveTextContent("1 open deal");
    expect(screen.getByRole("link", { name: /Expected revenue/ })).toHaveTextContent("No open deals yet");
  });
});
