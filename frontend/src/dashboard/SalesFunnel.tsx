import { useState } from "react";
import type { FunnelData, Stage } from "../api/types";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./Dashboard.module.css";
import { BAR_HEIGHT, funnelGeometry } from "./funnelGeometry";
import { useWidth } from "./useWidth";

const FILL: Record<Stage, { fill: string; ink: string; tint: string }> = {
  new: { fill: "var(--primary)", ink: "var(--fill-ink)", tint: "var(--tint-primary)" },
  qualified: { fill: "var(--secondary)", ink: "var(--fill-ink)", tint: "var(--tint-secondary)" },
  proposal: { fill: "var(--tertiary)", ink: "var(--fill-ink)", tint: "var(--tint-tertiary)" },
  negotiation: { fill: "var(--info)", ink: "var(--on-strong)", tint: "var(--tint-info)" },
  won: { fill: "var(--won)", ink: "var(--won-ink)", tint: "var(--tint-won)" },
  lost: { fill: "var(--lost)", ink: "var(--fill-ink)", tint: "var(--column)" },
};

/** H6: how much value reached each stage, as one joined shape, with the share kept at each step. */
export function SalesFunnel({ funnel }: { funnel: FunnelData }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const shape = funnelGeometry(funnel, Math.max(width, 300));

  const summary = shape.empty
    ? "Sales funnel: no deals created in the last 12 months."
    : `Sales funnel for deals created in the last 12 months: ${shape.bars.map((b) => `${b.label} ${b.value}`).join(", ")}. ${shape.connectors
        .map((c) => c.pill.text)
        .join(
          ", ",
        )}.${funnel.weakest !== null ? ` The weakest step is ${shape.connectors[funnel.weakest].pill.text}.` : ""}${
        shape.winRate ? ` ${shape.winRate} of the value that entered New was won.` : ""
      }`;

  return (
    <section className={styles.panel} aria-label="Sales funnel">
      <div className={styles.panelHead}>
        <h2>Sales funnel</h2>
        <span className={styles.sub}>deals created in the last 12 months</span>
      </div>
      {shape.empty ? (
        <p className={styles.empty}>Deals will show here once you've added some.</p>
      ) : (
        <>
          <div className={styles.rate}>
            <span className={styles.rateBig}>{shape.winRate}</span>
            <span className={styles.rateText}>of the value that entered New was won</span>
          </div>
          <div ref={ref} className={styles.chartBox} role="img" aria-label={summary}>
            {width > 0 && (
              <svg
                className={styles.funnelSvg}
                width={shape.width}
                height={shape.height}
                viewBox={`0 0 ${shape.width} ${shape.height}`}
              >
                {shape.connectors.map((c) => {
                  const weak = c.pill.weak;
                  return (
                    <g key={c.stage}>
                      <polygon points={c.points.map((p) => p.join(",")).join(" ")} fill={FILL[c.stage].tint} />
                      <rect
                        x={shape.centre - c.pill.width / 2}
                        y={c.y + 4}
                        width={c.pill.width}
                        height={22}
                        rx={11}
                        fill="var(--panel)"
                        stroke={weak ? "var(--tertiary-text)" : "var(--pill-edge)"}
                        strokeWidth={weak ? 1.5 : 1}
                      />
                      <text
                        x={shape.centre}
                        y={c.y + 19}
                        textAnchor="middle"
                        style={{ fill: weak ? "var(--tertiary-text)" : "var(--ink)", fontWeight: 500 }}
                      >
                        {c.pill.text}
                      </text>
                      <text x={shape.width} y={c.y + 19} textAnchor="end">
                        {c.dropped}
                      </text>
                    </g>
                  );
                })}
                {shape.bars.map((bar, i) => (
                  <g
                    key={bar.stage}
                    className={styles.funnelBar}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  >
                    <rect
                      x={bar.x}
                      y={bar.y}
                      width={bar.width}
                      height={BAR_HEIGHT}
                      rx={8}
                      fill={FILL[bar.stage].fill}
                    />
                    <text
                      x={shape.centre}
                      y={bar.y + 20}
                      textAnchor="middle"
                      style={{ fontFamily: "var(--sans)", fontSize: 13, fontWeight: 600, fill: FILL[bar.stage].ink }}
                    >
                      {bar.label}
                    </text>
                    <text
                      x={shape.width}
                      y={bar.y + 20}
                      textAnchor="end"
                      style={{ fill: "var(--ink)", fontSize: 13, fontWeight: 500 }}
                    >
                      {bar.value}
                    </text>
                  </g>
                ))}
              </svg>
            )}
            {hover !== null && (
              <div className={styles.funnelTip} style={{ left: shape.centre, top: shape.bars[hover].y - 6 }}>
                <ChartTooltip title={shape.bars[hover].label}>
                  <span className={styles.m}>{shape.bars[hover].value}</span>
                  {shape.bars[hover].share !== null && `, ${shape.bars[hover].share}% of New`}
                </ChartTooltip>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
