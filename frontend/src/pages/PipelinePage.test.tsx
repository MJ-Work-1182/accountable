import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/render";
import { formReplies, meta, pipeline, renderPage, serverError } from "../test/pagesFixtures";
import { PipelinePage } from "./PipelinePage";

function renderPipeline() {
  return renderPage(<PipelinePage />, { route: "/pipeline", path: "pipeline" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PipelinePage", () => {
  it("shows the board, with the open pipeline and expected revenue above it (P3)", async () => {
    mockApi({ "/api/pipeline": { body: pipeline() }, "/api/meta": { body: meta } });
    renderPipeline();
    expect(screen.getByText("Loading…")).toBeInTheDocument();

    const proposal = await screen.findByRole("region", { name: "Proposal" });
    expect(within(proposal).getByText("Fleet renewal")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Won" })).toHaveTextContent("Old contract");
    // Won deals aren't part of the open pipeline.
    expect(screen.getByTestId("open-pipeline")).toHaveTextContent("$58,000");
    expect(screen.getByTestId("expected-revenue")).toHaveTextContent("$25,000");
  });

  it("opens the add deal form", async () => {
    mockApi({ ...formReplies, "/api/pipeline": { body: pipeline() } });
    const user = userEvent.setup();
    renderPipeline();

    await screen.findByRole("region", { name: "Proposal" });
    await user.click(screen.getAllByRole("button", { name: "Add deal" })[0]);
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("says the board failed to load, and Try again reads it again", async () => {
    let fail = true;
    const fetchMock = mockApi({
      "/api/pipeline": () => (fail ? serverError : { body: pipeline() }),
      "/api/meta": { body: meta },
    });
    const user = userEvent.setup();
    renderPipeline();

    expect(await screen.findByText("Couldn't load the pipeline. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Proposal" })).toBeInTheDocument();
    // Only what failed is read again.
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/meta")).toHaveLength(1);
  });

  it("says the board failed to load when the stages can't be read", async () => {
    let fail = true;
    const fetchMock = mockApi({
      "/api/pipeline": { body: pipeline() },
      "/api/meta": () => (fail ? serverError : { body: meta }),
    });
    const user = userEvent.setup();
    renderPipeline();

    expect(await screen.findByText("Couldn't load the pipeline. Try again.")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Proposal" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/pipeline")).toHaveLength(1);
  });
});
