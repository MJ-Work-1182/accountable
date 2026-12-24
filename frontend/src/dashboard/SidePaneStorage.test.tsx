import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SidePane } from "./SidePane";
import { useSidePane } from "./useSidePane";

function Harness() {
  const [open, setOpen] = useSidePane();
  return (
    <SidePane open={open} onOpenChange={setOpen} overdue={0} upcoming={2}>
      <p>Follow-up list</p>
    </SidePane>
  );
}

afterEach(() => vi.restoreAllMocks());

describe("SidePane when the browser refuses storage", () => {
  it("starts open and still folds, as in a private window", async () => {
    const refuse = () => {
      throw new DOMException("Storage is disabled", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByText("Follow-up list")).toBeInTheDocument();
    expect(screen.queryByText(/overdue/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hide follow-ups" }));
    expect(screen.getByRole("button", { name: "Show follow-ups" })).toBeInTheDocument();
    expect(screen.getByTestId("strip-upcoming")).toHaveTextContent("2");
  });
});
