import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useToday } from "./useToday";

describe("useToday", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 30));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rolls over at midnight", () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe("2026-12-31");
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe("2027-01-01");
  });

  it("checks again when the window is used again", () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe("2026-12-31");
    // The computer slept past midnight: no timer has fired yet.
    vi.setSystemTime(new Date(2027, 0, 1, 8, 0));
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(result.current).toBe("2027-01-01");

    vi.setSystemTime(new Date(2027, 0, 2, 8, 0));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe("2027-01-02");
  });
});
