import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { invalidateAfter } from "./queries";

const KEYS = [
  ["deals"],
  ["deal", 100],
  ["deal", 101],
  ["timeline", "deal", 100, 50],
  ["timeline", "contact", 100, 50],
  ["delete-preview", "deal", 100],
  ["dashboard", "2026-12-22"],
];

/** A client holding an answer for each key, none of them invalidated yet. */
function clientWithAnswers() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  for (const key of KEYS) queryClient.setQueryData(key, { stored: true });
  return queryClient;
}

function invalidated(queryClient: QueryClient) {
  return KEYS.filter((key) => queryClient.getQueryState(key)?.isInvalidated);
}

describe("invalidateAfter", () => {
  it("marks everything for refetching after a write", async () => {
    const queryClient = clientWithAnswers();
    await invalidateAfter(queryClient);
    expect(invalidated(queryClient)).toEqual(KEYS);
  });

  it("leaves alone the queries of a record that was just deleted, which would only answer not found", async () => {
    const queryClient = clientWithAnswers();
    await invalidateAfter(queryClient, { kind: "deal", id: 100 });
    expect(invalidated(queryClient)).toEqual([
      ["deals"],
      ["deal", 101],
      ["timeline", "contact", 100, 50],
      ["dashboard", "2026-12-22"],
    ]);
  });
});
