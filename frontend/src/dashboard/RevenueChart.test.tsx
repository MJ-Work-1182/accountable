import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { giveElementsWidth, hoverChart, months, preferReducedMotion, resizeObserved } from "../test/dashboardFixtures";
import { RevenueChart } from "./RevenueChart";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// March is the best month; December is the unfinished current month.
const year = months("2026-12", [
  { revenue: 1000 },
  {},
  { revenue: 40000 },
  ...Array.from({ length: 8 }, () => ({ revenue: 5000 })),
  { revenue: 2500 },
]);
const best = { month: "2026-03", label: "Mar", revenue: 40000 };

function chart() {
  return screen.getByRole("img", { name: /^Revenue won by month/ });
}

describe("RevenueChart", () => {
  it("reads out every month, the month so far and the best month", () => {
    giveElementsWidth(600);
    render(<RevenueChart months={year} best={best} />);

    expect(screen.getByRole("heading", { name: "Revenue won by month" })).toBeInTheDocument();
    expect(screen.getByText("Jan to Dec 2026")).toBeInTheDocument();
    expect(screen.getByText(/This month so far/)).toHaveTextContent("This month so far $2,500");
    expect(screen.getByText(/Best month March/)).toHaveTextContent("Best month March $40,000");
    expect(chart()).toHaveAccessibleName(
      "Revenue won by month, Jan to Dec 2026: Jan $1,000, Feb $0, Mar $40,000, Apr $5,000, May $5,000, " +
        "Jun $5,000, Jul $5,000, Aug $5,000, Sep $5,000, Oct $5,000, Nov $5,000, Dec $2,500 so far. " +
        "Best month Mar $40,000.",
    );
  });

  it("draws the line, marks the month so far and pins the best month's revenue", () => {
    giveElementsWidth(600);
    preferReducedMotion(true);
    render(<RevenueChart months={year} best={best} />);

    const drawing = chart();
    expect(drawing.querySelector("svg")).toHaveAttribute("width", "600");
    expect(drawing).toHaveTextContent("so far");
    expect(drawing).toHaveTextContent("$40,000");
    // The Y axis goes up in round steps.
    expect(drawing).toHaveTextContent("$20k");
  });

  it("shows a month's revenue on hover, and says when the month isn't over", async () => {
    giveElementsWidth(600);
    preferReducedMotion(true);
    render(<RevenueChart months={year} best={best} />);

    hoverChart(chart(), 300);
    expect(await screen.findByText("Jul 2026")).toBeInTheDocument();
    expect(screen.getByText("Jul 2026").parentElement).toHaveTextContent("$5,000 won");

    hoverChart(chart(), 530);
    expect(await screen.findByText("Dec 2026, so far")).toBeInTheDocument();
  });

  it("names both years when the twelve months span two", () => {
    giveElementsWidth(600);
    const spanning = months("2026-06", [{ revenue: 3000 }]);
    render(<RevenueChart months={spanning} best={{ month: "2025-07", label: "Jul", revenue: 3000 }} />);

    expect(screen.getByText("Jul 2025 to Jun 2026")).toBeInTheDocument();
    expect(screen.getByText(/This month so far/)).toHaveTextContent("This month so far $0");
    expect(screen.getByText(/Best month July/)).toBeInTheDocument();
  });

  it("leaves out the best month when there isn't one", () => {
    giveElementsWidth(600);
    const noCurrent = year.map((m) => ({ ...m, current: false }));
    render(<RevenueChart months={noCurrent} best={null} />);

    expect(screen.queryByText(/Best month/)).not.toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(expect.stringMatching(/Dec \$2,500\.$/));
    expect(chart()).not.toHaveTextContent("so far");
  });

  it("says nothing has been won yet when every month is empty", () => {
    render(<RevenueChart months={months("2026-12")} best={null} />);

    expect(screen.getByText("Revenue will show here once you've won a deal.")).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName("Revenue won by month, Jan to Dec 2026: nothing won yet.");
  });

  it("copes with no months at all", () => {
    render(<RevenueChart months={[]} best={null} />);

    expect(screen.getByText("Revenue will show here once you've won a deal.")).toBeInTheDocument();
    expect(screen.getByText(/This month so far/)).toHaveTextContent("This month so far $0");
  });

  it("waits for a width before drawing, and follows the panel as it resizes", () => {
    const resize = resizeObserved();
    render(<RevenueChart months={year} best={best} />);
    expect(chart().querySelector("svg")).not.toBeInTheDocument();

    act(() => resize(480));
    expect(chart().querySelector("svg")).toHaveAttribute("width", "480");
  });

  it("draws the line in once, then stops animating", () => {
    vi.useFakeTimers();
    giveElementsWidth(600);
    preferReducedMotion(false);
    render(<RevenueChart months={year} best={best} />);

    act(() => vi.advanceTimersByTime(1000));
    expect(chart().querySelector("svg")).toBeInTheDocument();
  });
});
