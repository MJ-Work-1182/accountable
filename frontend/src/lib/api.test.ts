import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, ConnectionLost, useConnectionLost } from "./api";

function reply(status: number, body: string, contentType: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status, headers: { "content-type": contentType } })),
  );
}

async function failure(): Promise<unknown> {
  try {
    await api("/meta");
  } catch (error) {
    return error;
  }
  throw new Error("expected the request to fail");
}

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("reads an error from the backend as a failed request, not a lost connection (N6)", async () => {
    const banner = renderHook(() => useConnectionLost());
    reply(500, JSON.stringify({ detail: "Something went wrong. Try again." }), "application/json");
    const error = await act(failure);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Something went wrong. Try again.");
    expect(banner.result.current).toBe(false);
  });

  it("reads the dev server's plain-text error as the backend being down (N5)", async () => {
    const banner = renderHook(() => useConnectionLost());
    reply(500, "", "text/plain");
    expect(await act(failure)).toBeInstanceOf(ConnectionLost);
    expect(banner.result.current).toBe(true);

    // The next answer from the backend clears the banner.
    reply(200, JSON.stringify({ ok: true }), "application/json");
    await act(() => api("/meta"));
    expect(banner.result.current).toBe(false);
  });

  it("reads a request that can't be sent at all as a lost connection (N5)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))),
    );
    expect(await act(failure)).toBeInstanceOf(ConnectionLost);
    reply(200, "{}", "application/json");
    await act(() => api("/meta"));
  });
});
