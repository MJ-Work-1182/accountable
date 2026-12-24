import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import type { Month } from "../api/types";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./Dashboard.module.css";
import { monthSpan } from "./RevenueChart";
import { prefersReducedMotion, useWidth } from "./useWidth";

const WON = "var(--primary)";
const LOST = "var(--lost)";
const MUTED = "var(--ink-muted)";
const HEIGHT = 300;

/** H4: deals won and lost per month, side by side. The current month is paler. */
export function WonLostChart({ months }: { months: Month[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const empty = months.every((m) => m.won === 0 && m.lost === 0);
  const top = Math.max(4, ...months.map((m) => Math.max(m.won, m.lost)));
  const plural = (n: number, one: string) => `${n} ${one}`;
  const summary = empty
    ? `Deals won and lost by month, ${monthSpan(months)}: none yet.`
    : `Deals won and lost by month, ${monthSpan(months)}: ${months
        .map((m) => `${m.label} ${plural(m.won, "won")}, ${plural(m.lost, "lost")}${m.current ? " so far" : ""}`)
        .join("; ")}.`;

  return (
    <section className={styles.panel} aria-label="Deals won and lost">
      <div className={styles.panelHead}>
        <h2>Deals won and lost</h2>
        <div className={styles.legend} aria-hidden="true">
          <span>
            <i style={{ background: WON }} />
            Won
          </span>
          <span>
            <i style={{ background: LOST }} />
            Lost
          </span>
        </div>
      </div>
      <div ref={ref} className={styles.chartBox} style={{ height: HEIGHT }} role="img" aria-label={summary}>
        {empty ? (
          <p className={styles.empty}>Won and lost deals will show here once deals close.</p>
        ) : (
          width > 0 && (
            <BarChart
              width={width}
              height={HEIGHT}
              data={months}
              margin={{ top: 20, right: 0, bottom: 0, left: 0 }}
              barGap={2}
              barCategoryGap="20%"
              accessibilityLayer={false}
            >
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis
                dataKey="month"
                tickFormatter={(month: string) => months.find((m) => m.month === month)?.label.charAt(0) ?? ""}
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{ fill: MUTED, fontSize: 11, fontFamily: "var(--mono)" }}
              />
              <YAxis
                orientation="right"
                allowDecimals={false}
                domain={[0, top]}
                axisLine={false}
                tickLine={false}
                width={26}
                tick={{ fill: MUTED, fontSize: 11, fontFamily: "var(--mono)" }}
              />
              <Tooltip
                cursor={{ fill: "var(--hover-band)" }}
                content={({ active, payload }) => {
                  const month = active && payload?.[0] ? (payload[0].payload as Month) : null;
                  return month ? (
                    <ChartTooltip title={`${month.label} ${month.year}${month.current ? ", so far" : ""}`}>
                      <span className={styles.m}>{month.won}</span> won, <span className={styles.m}>{month.lost}</span>{" "}
                      lost
                    </ChartTooltip>
                  ) : null;
                }}
              />
              <Bar
                dataKey="won"
                fill={WON}
                radius={[3, 3, 0, 0]}
                maxBarSize={10}
                isAnimationActive={!prefersReducedMotion()}
                animationDuration={400}
                label={(props: {
                  x?: number | string;
                  y?: number | string;
                  width?: number | string;
                  index?: number;
                }) =>
                  months[props.index ?? -1]?.current ? (
                    <text
                      x={Number(props.x) + Number(props.width) + 1}
                      y={Number(props.y) - 8}
                      textAnchor="middle"
                      fill={MUTED}
                      fontSize={11}
                      fontFamily="var(--mono)"
                    >
                      so far
                    </text>
                  ) : (
                    <g />
                  )
                }
              >
                {months.map((m) => (
                  <Cell key={m.month} fillOpacity={m.current ? 0.45 : 1} />
                ))}
              </Bar>
              <Bar
                dataKey="lost"
                fill={LOST}
                radius={[3, 3, 0, 0]}
                maxBarSize={10}
                isAnimationActive={!prefersReducedMotion()}
                animationDuration={400}
              >
                {months.map((m) => (
                  <Cell key={m.month} fillOpacity={m.current ? 0.45 : 1} />
                ))}
              </Bar>
            </BarChart>
          )
        )}
      </div>
    </section>
  );
}
