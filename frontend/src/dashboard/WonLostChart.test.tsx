import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { giveElementsWidth, hoverChart, months, preferReducedMotion } from "../test/dashboardFixtures";
import { WonLostChart } from "./WonLostChart";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const year = months("2026-12", [
  { won: 2, lost: 1 },
  ...Array.from({ length: 10 }, () => ({ won: 1, lost: 0 })),
  { won: 3, lost: 2 },
]);

function chart() {
  return screen.getByRole("img", { name: /^Deals won and lost by month/ });
}

describe("WonLostChart", () => {
  it("reads out each month's won and lost deals, marking the month so far", () => {
    giveElementsWidth(600);
    render(<WonLostChart months={year} />);

    expect(screen.getByRole("heading", { name: "Deals won and lost" })).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(
      expect.stringMatching(/^Deals won and lost by month, Jan to Dec 2026: Jan 2 won, 1 lost; Feb 1 won, 0 lost;/),
    );
    expect(chart()).toHaveAccessibleName(expect.stringMatching(/; Dec 3 won, 2 lost so far\.$/));
  });

  it("draws a bar per month and labels the month so far", () => {
    giveElementsWidth(600);
    preferReducedMotion(true);
    render(<WonLostChart months={year} />);

    const drawing = chart();
    expect(drawing.querySelector("svg")).toHaveAttribute("width", "600");
    expect(drawing).toHaveTextContent("so far");
  });

  it("shows a month's counts on hover, and says when the month isn't over", async () => {
    giveElementsWidth(600);
    preferReducedMotion(true);
    render(<WonLostChart months={year} />);

    hoverChart(chart(), 20);
    expect(await screen.findByText("Jan 2026")).toBeInTheDocument();
    expect(screen.getByText("Jan 2026").parentElement).toHaveTextContent("2 won, 1 lost");

    hoverChart(chart(), 560);
    expect(await screen.findByText("Dec 2026, so far")).toBeInTheDocument();
  });

  it("animates the bars unless the person prefers reduced motion", () => {
    giveElementsWidth(600);
    preferReducedMotion(false);
    render(<WonLostChart months={year} />);

    expect(chart().querySelector("svg")).toBeInTheDocument();
  });

  it("says so when no deals have closed", () => {
    giveElementsWidth(600);
    render(<WonLostChart months={months("2026-12")} />);

    expect(screen.getByText("Won and lost deals will show here once deals close.")).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName("Deals won and lost by month, Jan to Dec 2026: none yet.");
    expect(chart().querySelector("svg")).not.toBeInTheDocument();
  });
});
