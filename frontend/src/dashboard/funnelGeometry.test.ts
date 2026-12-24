import { describe, expect, it } from "vitest";
import type { FunnelData, Stage } from "../api/types";
import { BAR_HEIGHT, funnelGeometry, GAP, MIN_BAR } from "./funnelGeometry";

const ORDER: Stage[] = ["new", "qualified", "proposal", "negotiation", "won"];

function funnel(
  values: number[],
  shares: (number | null)[],
  weakest: number | null,
  winRate: number | null,
): FunnelData {
  return {
    stages: ORDER.map((stage, i) => ({ stage, value: values[i], count: values[i] > 0 ? 1 : 0 })),
    steps: ORDER.slice(1).map((to, i) => ({
      from_stage: ORDER[i],
      to_stage: to,
      share: shares[i],
      dropped: values[i] - values[i + 1],
    })),
    weakest,
    win_rate: winRate,
  };
}

const sample = funnel([2_960_000, 2_310_000, 1_720_000, 1_390_000, 1_040_500], [78, 74, 81, 75], 1, 35);

describe("funnelGeometry", () => {
  it("makes the top bar the widest and the others in proportion", () => {
    const shape = funnelGeometry(sample, 440);
    expect(shape.bars[0].width).toBe(250);
    expect(shape.bars[1].width).toBeCloseTo((250 * 2_310_000) / 2_960_000, 5);
    expect(shape.bars.map((b) => b.label)).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won"]);
    expect(shape.bars[4].value).toBe("$1,040,500");
  });

  it("keeps every bar at least 84px wide so its name fits", () => {
    const shape = funnelGeometry(funnel([1_000_000, 10_000, 5_000, 0, 0], [1, 50, 0, null], 3, 0), 440);
    expect(shape.bars.slice(1).every((b) => b.width === MIN_BAR)).toBe(true);
  });

  it("centres the bars and stacks them with a connector between each", () => {
    const shape = funnelGeometry(sample, 440);
    for (const bar of shape.bars) expect(bar.x + bar.width / 2).toBeCloseTo(shape.centre, 5);
    expect(shape.bars.map((b) => b.y)).toEqual([0, 60, 120, 180, 240]);
    expect(shape.height).toBe(5 * BAR_HEIGHT + 4 * GAP);
    expect(shape.connectors).toHaveLength(4);
  });

  it("tapers each connector from the bar above to the bar below", () => {
    const shape = funnelGeometry(sample, 440);
    const [first] = shape.connectors;
    const [a, b, c, d] = first.points;
    expect(a[1]).toBe(BAR_HEIGHT);
    expect(c[1]).toBe(BAR_HEIGHT + GAP);
    expect(b[0] - a[0]).toBeCloseTo(shape.bars[0].width, 5);
    expect(c[0] - d[0]).toBeCloseTo(shape.bars[1].width, 5);
    expect(first.stage).toBe("qualified");
  });

  it("labels each step with the share kept and the value that dropped out", () => {
    const shape = funnelGeometry(sample, 440);
    expect(shape.connectors.map((c) => c.pill.text)).toEqual([
      "78% reach Qualified",
      "74% reach Proposal",
      "81% reach Negotiation",
      "75% reach Won",
    ]);
    expect(shape.connectors[0].dropped).toBe("−$650k");
  });

  it("marks the weakest step", () => {
    const shape = funnelGeometry(sample, 440);
    expect(shape.connectors.map((c) => c.pill.weak)).toEqual([false, true, false, false]);
    expect(shape.connectors[1].dropped).toBe("−$590k, weakest step");
  });

  it("gives the win rate", () => {
    expect(funnelGeometry(sample, 440).winRate).toBe("35%");
  });

  it("handles all zeros without dividing by zero", () => {
    const shape = funnelGeometry(funnel([0, 0, 0, 0, 0], [null, null, null, null], null, null), 440);
    expect(shape.empty).toBe(true);
    expect(shape.winRate).toBeNull();
    expect(shape.bars.every((b) => b.width === MIN_BAR && Number.isFinite(b.x))).toBe(true);
    expect(shape.bars.every((b) => b.share === null)).toBe(true);
    expect(shape.connectors.map((c) => c.pill.text)[0]).toBe("– reach Qualified");
    expect(shape.connectors.some((c) => c.pill.weak)).toBe(false);
    expect(shape.connectors[0].dropped).toBe("−$0");
  });

  it("fits a narrower panel", () => {
    const shape = funnelGeometry(sample, 360);
    expect(shape.bars[0].width).toBe(170);
    expect(shape.centre - shape.bars[0].width / 2).toBeGreaterThanOrEqual(0);
  });
});
