import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { mockApi } from "./test/render";
import { dashboard } from "./test/pagesFixtures";

afterEach(() => {
  vi.restoreAllMocks();
});

it("starts the app in the page's root element", async () => {
  mockApi({ "/api/dashboard": { body: dashboard() } });
  document.body.innerHTML = '<div id="root"></div>';
  window.history.replaceState(null, "", "/");

  await import("./main");

  expect(await screen.findByRole("heading", { name: "Dashboard", level: 1 })).toBeInTheDocument();
  expect(await screen.findByTestId("summary")).toBeInTheDocument();
  expect(document.getElementById("root")).toContainElement(screen.getByRole("navigation", { name: "Sections" }));
});
