import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FollowUpChip } from "./FollowUpChip";

const TODAY = "2026-12-22";

describe("FollowUpChip", () => {
  it("shows an upcoming follow-up's date", () => {
    render(<FollowUpChip date="2026-12-24" done={false} today={TODAY} />);
    expect(screen.getByText("Follow up 24 Dec")).toBeInTheDocument();
  });

  it("flags an overdue follow-up", () => {
    render(<FollowUpChip date="2026-12-20" done={false} today={TODAY} />);
    expect(screen.getByText("Follow up 20 Dec · Overdue")).toBeInTheDocument();
  });

  it("says when a follow-up is done, even if its date has passed", () => {
    render(<FollowUpChip date="2026-12-20" done today={TODAY} />);
    expect(screen.getByText(/Follow up 20 Dec/)).toHaveTextContent("Follow up 20 Dec, done");
    expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
  });
});
