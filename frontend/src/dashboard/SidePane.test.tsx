import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { SidePane } from "./SidePane";
import { useSidePane } from "./useSidePane";

function Harness() {
  const [open, setOpen] = useSidePane();
  return (
    <SidePane open={open} onOpenChange={setOpen} overdue={6} upcoming={5}>
      <p>Follow-up list</p>
    </SidePane>
  );
}

describe("SidePane", () => {
  beforeEach(() => window.localStorage.clear());

  it("names its fold button and says it's expanded", () => {
    render(<Harness />);
    const hide = screen.getByRole("button", { name: "Hide follow-ups" });
    expect(hide).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Follow-up list")).toBeInTheDocument();
    expect(screen.getByText("6 overdue")).toBeInTheDocument();
  });

  it("folds to a strip showing the overdue and next-7-days counts, and moves focus", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Hide follow-ups" }));

    const show = screen.getByRole("button", { name: "Show follow-ups" });
    expect(show).toHaveAttribute("aria-expanded", "false");
    expect(show).toHaveFocus();
    expect(screen.queryByText("Follow-up list")).not.toBeInTheDocument();
    expect(screen.getByTestId("strip-overdue")).toHaveTextContent("6");
    expect(screen.getByText("overdue")).toBeInTheDocument();
    expect(screen.getByTestId("strip-upcoming")).toHaveTextContent("5");
    expect(screen.getByText("next 7 days")).toBeInTheDocument();

    await user.click(show);
    expect(screen.getByRole("button", { name: "Hide follow-ups" })).toHaveFocus();
    expect(screen.getByText("Follow-up list")).toBeInTheDocument();
  });

  it("doesn't take focus when it first appears folded", () => {
    window.localStorage.setItem("accountable.followUpsPane", "closed");
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Show follow-ups" })).not.toHaveFocus();
  });
});
