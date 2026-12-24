import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Summary } from "./Summary";

afterEach(() => vi.useRealTimers());

function at(hour: number) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 22, hour, 30));
}

describe("Summary", () => {
  it("greets for the time of day and says what's overdue and late", () => {
    at(9);
    render(<Summary overdue={6} late={4} />);

    expect(screen.getByTestId("summary")).toHaveTextContent(
      "Good morning. 6 follow-ups overdue and 4 deals running late.",
    );
    expect(screen.getByText("6 follow-ups overdue")).toBeInTheDocument();
  });

  it("says when nothing is overdue", () => {
    at(20);
    render(<Summary overdue={0} late={0} />);

    expect(screen.getByTestId("summary")).toHaveTextContent("Good evening. Nothing overdue. Here's where sales stand.");
  });
});
