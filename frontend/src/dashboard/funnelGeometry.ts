// The sales funnel's shape (H6), worked out apart from the drawing so it can be tested.
import { STAGE_LABELS, type FunnelData, type Stage } from "../api/types";
import { cents } from "../lib/api";
import { formatMoney, formatMoneyShort } from "../lib/money";

export const BAR_HEIGHT = 30;
export const GAP = 30;
export const MIN_BAR = 84;

export type FunnelBar = {
  stage: Stage;
  label: string;
  value: string;
  share: number | null;
  x: number;
  y: number;
  width: number;
};
export type FunnelConnector = {
  /** Lower stage, whose tint fills the connector. */
  stage: Stage;
  points: [number, number][];
  y: number;
  pill: { text: string; width: number; weak: boolean };
  dropped: string;
};
export type FunnelShape = {
  bars: FunnelBar[];
  connectors: FunnelConnector[];
  height: number;
  width: number;
  centre: number;
  winRate: string | null;
  empty: boolean;
};

/** Lays the funnel out for a drawing `width` px wide, with the values in a right-hand column. */
export function funnelGeometry(funnel: FunnelData, width: number): FunnelShape {
  const maxBar = Math.max(MIN_BAR, Math.min(250, width - 190));
  const centre = Math.max(maxBar / 2, Math.min(140, width - 300 + maxBar / 2));
  const top = funnel.stages[0]?.value ?? 0;
  const widths = funnel.stages.map((s) => (top > 0 ? Math.max(MIN_BAR, (maxBar * s.value) / top) : MIN_BAR));

  const bars: FunnelBar[] = funnel.stages.map((s, i) => ({
    stage: s.stage,
    label: STAGE_LABELS[s.stage],
    value: formatMoney(cents(s.value)),
    share: top > 0 ? Math.round((s.value * 100) / top) : null,
    x: centre - widths[i] / 2,
    y: i * (BAR_HEIGHT + GAP),
    width: widths[i],
  }));

  const connectors: FunnelConnector[] = funnel.steps.map((step, i) => {
    const y0 = bars[i].y + BAR_HEIGHT;
    const y1 = bars[i + 1].y;
    const above = widths[i] / 2;
    const below = widths[i + 1] / 2;
    const weak = funnel.weakest === i;
    const text =
      step.share === null
        ? `– reach ${STAGE_LABELS[step.to_stage]}`
        : `${step.share}% reach ${STAGE_LABELS[step.to_stage]}`;
    return {
      stage: step.to_stage,
      points: [
        [centre - above, y0],
        [centre + above, y0],
        [centre + below, y1],
        [centre - below, y1],
      ],
      y: y0,
      pill: { text, width: text.length * 6.6 + 18, weak },
      dropped: `−${formatMoneyShort(cents(step.dropped))}${weak ? ", weakest step" : ""}`,
    };
  });

  const count = bars.length;
  return {
    bars,
    connectors,
    height: count * BAR_HEIGHT + Math.max(0, count - 1) * GAP,
    width,
    centre,
    winRate: funnel.win_rate === null ? null : `${funnel.win_rate}%`,
    empty: top <= 0,
  };
}
