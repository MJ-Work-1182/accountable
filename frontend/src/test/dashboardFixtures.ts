// Dashboard replies shaped like backend/accountable/dashboard.py sends them, for component tests.
import { fireEvent } from "@testing-library/react";
import { vi } from "vitest";
import type { FollowUp, FunnelData, Month } from "../api/types";

const LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Twelve months ending with the current one, `last` ("YYYY-MM"), with the figures given per month. */
export function months(last: string, figures: Partial<Pick<Month, "revenue" | "won" | "lost">>[] = []): Month[] {
  const [year, month] = last.split("-").map(Number);
  const end = year * 12 + month - 1;
  return Array.from({ length: 12 }, (_, i) => {
    const key = end - 11 + i;
    const y = Math.floor(key / 12);
    const m = key % 12;
    return {
      month: `${y}-${String(m + 1).padStart(2, "0")}`,
      label: LABELS[m],
      year: y,
      current: i === 11,
      revenue: 0,
      won: 0,
      lost: 0,
      ...figures[i],
    };
  });
}

export function followUp(id: number, description: string, date: string, about: Partial<FollowUp> = {}): FollowUp {
  return { id, type: "call", description, follow_up_date: date, deal: null, contact: null, ...about };
}

export const funnel: FunnelData = {
  stages: [
    { stage: "new", value: 100000, count: 10 },
    { stage: "qualified", value: 60000, count: 6 },
    { stage: "proposal", value: 30000, count: 3 },
    { stage: "negotiation", value: 20000, count: 2 },
    { stage: "won", value: 12000, count: 1 },
  ],
  steps: [
    { from_stage: "new", to_stage: "qualified", share: 60, dropped: 40000 },
    { from_stage: "qualified", to_stage: "proposal", share: 50, dropped: 30000 },
    { from_stage: "proposal", to_stage: "negotiation", share: 67, dropped: 10000 },
    { from_stage: "negotiation", to_stage: "won", share: 60, dropped: 8000 },
  ],
  weakest: 1,
  win_rate: 12,
};

export const emptyFunnel: FunnelData = {
  stages: funnel.stages.map((s) => ({ ...s, value: 0, count: 0 })),
  steps: funnel.steps.map((s) => ({ ...s, share: null, dropped: 0 })),
  weakest: null,
  win_rate: null,
};

/**
 * Gives every element a width, as a browser would, so charts that wait for one draw in jsdom.
 * Restore it with `vi.restoreAllMocks()`.
 */
export function giveElementsWidth(width: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
}

/** Says whether the person asked for reduced motion. Restore it with `vi.unstubAllGlobals()`. */
export function preferReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce && query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

/**
 * Stands in for ResizeObserver so a test can resize what's observed. Elements start with no width,
 * as in jsdom. Restore it with `vi.unstubAllGlobals()`.
 */
export function resizeObserved() {
  const callbacks: ResizeObserverCallback[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  return (width: number) =>
    callbacks.forEach((callback) =>
      callback([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver),
    );
}

/**
 * Moves the mouse over a Recharts chart drawn inside `chart`, `x` px from its left edge. jsdom lays
 * nothing out, so the chart is given the size it was drawn at. Restore it with `vi.restoreAllMocks()`.
 */
export function hoverChart(chart: HTMLElement, x: number) {
  const wrapper = chart.querySelector<HTMLElement>(".recharts-wrapper");
  const svg = wrapper?.querySelector("svg");
  if (!wrapper || !svg) throw new Error("The chart hasn't drawn yet");
  const width = Number(svg.getAttribute("width"));
  const height = Number(svg.getAttribute("height"));
  vi.spyOn(wrapper, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: 0, y: 0, width, height }));
  fireEvent.mouseMove(wrapper, { clientX: x, clientY: height / 2 });
}
