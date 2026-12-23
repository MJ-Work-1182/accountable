import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PANE_KEY, useSidePane } from "./useSidePane";

describe("useSidePane", () => {
  beforeEach(() => window.localStorage.clear());

  it("is open by default", () => {
    const { result } = renderHook(() => useSidePane());
    expect(result.current[0]).toBe(true);
  });

  it("stores the choice in localStorage", () => {
    const { result } = renderHook(() => useSidePane());
    act(() => result.current[1](false));
    expect(result.current[0]).toBe(false);
    expect(window.localStorage.getItem(PANE_KEY)).toBe("closed");
    act(() => result.current[1](true));
    expect(window.localStorage.getItem(PANE_KEY)).toBe("open");
  });

  it("reads the stored choice, as after a refresh", () => {
    window.localStorage.setItem(PANE_KEY, "closed");
    const { result } = renderHook(() => useSidePane());
    expect(result.current[0]).toBe(false);
  });
});
