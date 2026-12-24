import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../lib/api";
import { LateChip, StageChip, StatusChip } from "./Chip";
import { ConnectionBanner } from "./ConnectionBanner";
import { EmptyState } from "./EmptyState";
import { LoadFailed, Loading } from "./LoadFailed";
import { Money } from "./Money";
import { PageNotFound, RecordNotFound } from "./NotFound";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("chips", () => {
  it("name the stage and status beside their color", () => {
    render(
      <>
        <StageChip stage="negotiation" />
        <StatusChip status="qualified" />
        <StatusChip status="customer" />
        <LateChip />
      </>,
    );
    expect(screen.getByText("Negotiation")).toBeInTheDocument();
    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getByText("Customer")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
  });
});

describe("Money", () => {
  it("shows dollars from the server with the currency, and cents only when there are some", () => {
    render(
      <>
        <Money dollars={48000} />
        <Money dollars={48000.5} className="total" />
      </>,
    );
    expect(screen.getByText("$48,000")).toBeInTheDocument();
    expect(screen.getByText("$48,000.50")).toBeInTheDocument();
  });
});

describe("not found (N4)", () => {
  it("says the record no longer exists and links back to its section", () => {
    render(
      <MemoryRouter>
        <RecordNotFound kind="contact" />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "This contact no longer exists." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Contacts" })).toHaveAttribute("href", "/contacts");
  });

  it("says a page doesn't exist and links to the Dashboard", () => {
    render(
      <MemoryRouter>
        <PageNotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "This page doesn't exist." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the Dashboard" })).toHaveAttribute("href", "/");
  });
});

describe("EmptyState", () => {
  it("shows its text and anything offered with it", () => {
    render(
      <EmptyState text="No deals yet." compact>
        <button type="button">Add deal</button>
      </EmptyState>,
    );
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
  });
});

describe("LoadFailed and Loading (N6)", () => {
  it("says what couldn't load and offers Try again", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<LoadFailed what="the deals" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the deals. Try again.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("says 'this' when it isn't told what failed", () => {
    render(<LoadFailed onRetry={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load this. Try again.");
  });

  it("says it's loading", () => {
    render(<Loading />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });
});

describe("ConnectionBanner (N5)", () => {
  it("shows while the backend can't be reached and goes once a reply arrives", async () => {
    render(<ConnectionBanner />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await act(() => expect(api("/meta")).rejects.toThrow("Can't reach Accountable"));
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach Accountable. Check that it's still running.");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    await act(() => api("/meta"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
