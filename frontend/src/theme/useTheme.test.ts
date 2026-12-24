import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_KEY, useTheme } from "./useTheme";

const html = document.documentElement;

describe("useTheme", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    delete html.dataset.theme;
    vi.restoreAllMocks();
  });

  it("starts light when <html> has no data-theme", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("light");
  });

  it("starts dark when the inline script set data-theme to dark", () => {
    html.dataset.theme = "dark";
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("dark");
  });

  it("sets data-theme and stores the choice on each toggle", () => {
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("dark");
    expect(html.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe("light");
    expect(html.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("still switches, with a warning, when the choice can't be stored", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggleTheme());

    expect(result.current.theme).toBe("dark");
    expect(html.dataset.theme).toBe("dark");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Couldn't save the mode"), expect.any(DOMException));
  });
});
