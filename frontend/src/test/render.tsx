// Shared helpers for component tests: render inside the app's providers at a given address, and
// answer the app's requests to /api from a table of canned replies.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { vi } from "vitest";

type Options = {
  /** The address to start at, such as "/deals/3". */
  route?: string;
  /** The route pattern the element is mounted at, such as "/deals/:id". */
  path?: string;
};

export function renderWithProviders(ui: ReactElement, { route = "/", path = "*" }: Options = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, networkMode: "always" }, mutations: { networkMode: "always" } },
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

type Reply =
  { status?: number; body: unknown } | ((init: RequestInit | undefined) => { status?: number; body: unknown });

/**
 * Answers fetch from `replies`, keyed by "METHOD /api/path" (query string included), or by
 * "/api/path" for a GET. Anything not in the table fails the test with a clear message.
 */
export function mockApi(replies: Record<string, Reply>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname + input.search : input.url;
    const method = init?.method ?? "GET";
    const reply = replies[`${method} ${url}`] ?? (method === "GET" ? replies[url] : undefined);
    if (!reply) {
      // fetch rejecting reads as a lost connection in the app, so say what was missing too.
      console.error(`No canned reply for ${method} ${url}`);
      throw new Error(`No canned reply for ${method} ${url}`);
    }
    const { status = 200, body } = typeof reply === "function" ? reply(init) : reply;
    // A 204 has no body, as the backend's deletes answer.
    if (status === 204) return new Response(null, { status });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
}
