import { describe, expect, it } from "vitest";
import { revenueAxis } from "./RevenueChart";

describe("revenueAxis", () => {
  it("uses round ticks with headroom, as in mockup 4", () => {
    // Best month $183,000 gives $0, $100k, $200k.
    const { top, ticks } = revenueAxis(183_000);
    expect(ticks).toEqual([0, 100_000, 200_000]);
    expect(top).toBeGreaterThan(183_000 * 1.1);
  });

  it("never puts the top of the plot at the highest month", () => {
    for (const max of [1, 7, 99, 140_000, 206_000, 250_000, 999_999, 3_400_000]) {
      const { top, ticks } = revenueAxis(max);
      expect(top).toBeGreaterThanOrEqual(max * 1.12);
      expect(ticks[0]).toBe(0);
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      expect(ticks.length).toBeLessThanOrEqual(4);
      expect(ticks[ticks.length - 1]).toBeLessThanOrEqual(top);
    }
  });

  it("copes with nothing won", () => {
    expect(revenueAxis(0)).toEqual({ top: 1, ticks: [0, 1] });
  });
});
