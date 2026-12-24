import { useEffect, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard, Month } from "../api/types";
import { cents } from "../lib/api";
import { formatMoney, formatMoneyShort } from "../lib/money";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./Dashboard.module.css";
import { prefersReducedMotion, useWidth } from "./useWidth";

// The panel's colors stay the same in both modes; only --feature, the panel itself, changes.
const LINE = "var(--primary)";
const PANEL = "var(--feature)";
const AXIS = "var(--sidebar-ink)";
const PILL_TEXT = "var(--fill-ink)";
const HEIGHT = 250;

/**
 * Round Y ticks with headroom above the highest month, as in mockup 4 ($0, $100k, $200k):
 * the step is 1, 2 or 5 times a power of ten, giving at most three steps, and the top
 * sits a little above the data so the line and its best-month pill aren't cut off.
 */
export function revenueAxis(max: number): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0, 1] };
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10].map((s) => s * power).find((s) => max / s <= 3) ?? 10 * power;
  const top = Math.max(max * 1.12, Math.floor(max / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
  return { top, ticks };
}

export function monthSpan(months: Month[]): string {
  if (months.length === 0) return "";
  const first = months[0];
  const last = months[months.length - 1];
  return first.year === last.year
    ? `${first.label} to ${last.label} ${last.year}`
    : `${first.label} ${first.year} to ${last.label} ${last.year}`;
}

/** The chart in words, for screen readers (Q3). */
function revenueSummary(months: Month[], best: Dashboard["best_month"]): string {
  const span = `Revenue won by month, ${monthSpan(months)}`;
  if (months.every((m) => m.revenue === 0)) return `${span}: nothing won yet.`;
  const each = months.map((m) => `${m.label} ${formatMoney(cents(m.revenue))}${m.current ? " so far" : ""}`);
  const bestMonth = best ? ` Best month ${best.label} ${formatMoney(cents(best.revenue))}.` : "";
  return `${span}: ${each.join(", ")}.${bestMonth}`;
}

type Row = {
  month: string;
  label: string;
  year: number;
  revenue: number;
  solid: number | null;
  dashed: number | null;
  current: boolean;
};

/** H3: revenue won per month on the feature panel. The unfinished month is dashed and marked "so far". */
export function RevenueChart({ months, best }: { months: Month[]; best: Dashboard["best_month"] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  // The line draws in once, over 600ms, and not again when the data refreshes.
  const [animate, setAnimate] = useState(() => !prefersReducedMotion());
  useEffect(() => {
    const timer = window.setTimeout(() => setAnimate(false), 900);
    return () => window.clearTimeout(timer);
  }, []);

  const last = months.length - 1;
  const hasCurrent = months[last]?.current ?? false;
  const rows: Row[] = months.map((m, i) => ({
    month: m.month,
    label: m.label,
    year: m.year,
    revenue: m.revenue,
    current: m.current,
    solid: hasCurrent && i === last ? null : m.revenue,
    dashed: hasCurrent && i >= last - 1 ? m.revenue : null,
  }));
  const axis = revenueAxis(Math.max(...months.map((m) => m.revenue), 0));
  const empty = months.every((m) => m.revenue === 0);
  const current = hasCurrent ? months[last] : null;
  const bestRow = best ? rows.find((r) => r.month === best.month) : undefined;

  const summary = revenueSummary(months, best);

  return (
    <section className={styles.revenue} aria-label="Revenue won by month">
      <div className={styles.panelHead}>
        <h2>Revenue won by month</h2>
        <span className={styles.sub}>{monthSpan(months)}</span>
      </div>
      <div className={styles.note}>
        This month so far <span className={styles.m}>{formatMoney(cents(current?.revenue ?? 0))}</span>
        {best && (
          <>
            &nbsp;&nbsp;·&nbsp;&nbsp;Best month {monthName(best.month)}{" "}
            <span className={styles.m}>{formatMoney(cents(best.revenue))}</span>
          </>
        )}
      </div>
      <div ref={ref} className={styles.chartBox} style={{ height: HEIGHT }} role="img" aria-label={summary}>
        {empty ? (
          <p className={styles.darkEmpty}>Revenue will show here once you've won a deal.</p>
        ) : (
          width > 0 && (
            <ComposedChart
              width={width}
              height={HEIGHT}
              data={rows}
              margin={{ top: 34, right: 0, bottom: 0, left: 0 }}
              accessibilityLayer={false}
            >
              <CartesianGrid vertical={false} horizontalValues={axis.ticks} stroke="var(--feature-grid)" />
              <XAxis
                dataKey="month"
                tickFormatter={(month: string) => rows.find((r) => r.month === month)?.label ?? ""}
                axisLine={false}
                tickLine={false}
                tick={{ fill: AXIS, fontSize: 11, fontFamily: "var(--mono)" }}
                interval={0}
                padding={{ left: 16, right: 16 }}
              />
              <YAxis
                orientation="right"
                domain={[0, axis.top]}
                ticks={axis.ticks}
                tickFormatter={(v: number) => formatMoneyShort(cents(v))}
                axisLine={false}
                tickLine={false}
                width={56}
                tick={{ fill: AXIS, fontSize: 11, fontFamily: "var(--mono)" }}
              />
              <Tooltip
                cursor={{ stroke: "var(--feature-cursor)" }}
                content={({ active, payload }) => {
                  const row = active && payload?.[0] ? (payload[0].payload as Row) : null;
                  return row ? (
                    <ChartTooltip title={`${row.label} ${row.year}${row.current ? ", so far" : ""}`}>
                      <span className={styles.m}>{formatMoney(cents(row.revenue))}</span> won
                    </ChartTooltip>
                  ) : null;
                }}
              />
              <Area
                dataKey="revenue"
                type="monotone"
                stroke="none"
                fill={LINE}
                fillOpacity={0.2}
                isAnimationActive={animate}
                animationDuration={600}
                activeDot={false}
              />
              <Line
                dataKey="solid"
                type="monotone"
                stroke={LINE}
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 5, fill: PANEL, stroke: LINE, strokeWidth: 2.5 }}
                isAnimationActive={animate}
                animationDuration={600}
              />
              <Line
                dataKey="dashed"
                type="monotone"
                stroke={LINE}
                strokeWidth={3}
                strokeDasharray="6 6"
                dot={false}
                activeDot={{ r: 5, fill: PANEL, stroke: LINE, strokeWidth: 2.5 }}
                isAnimationActive={false}
              />
              {current && (
                <ReferenceDot
                  x={current.month}
                  y={current.revenue}
                  r={4}
                  fill={PANEL}
                  stroke={LINE}
                  strokeWidth={2}
                  label={{
                    value: "so far",
                    position: "bottom",
                    offset: 10,
                    fill: AXIS,
                    fontSize: 11,
                    fontFamily: "var(--mono)",
                  }}
                />
              )}
              {bestRow && best && best.revenue > 0 && (
                <ReferenceDot
                  x={bestRow.month}
                  y={bestRow.revenue}
                  shape={(props: { cx?: number; cy?: number }) => (
                    <BestMonthMark cx={props.cx ?? 0} cy={props.cy ?? 0} text={formatMoney(cents(best.revenue))} />
                  )}
                />
              )}
            </ComposedChart>
          )
        )}
      </div>
    </section>
  );
}

function BestMonthMark({ cx, cy, text }: { cx: number; cy: number; text: string }) {
  const width = text.length * 7 + 22;
  return (
    <g>
      <circle cx={cx} cy={cy} r={5} fill={PANEL} stroke={LINE} strokeWidth={2.5} />
      <rect x={cx - width / 2} y={cy - 32} width={width} height={22} rx={11} fill={LINE} />
      <text
        x={cx}
        y={cy - 17}
        textAnchor="middle"
        fill={PILL_TEXT}
        fontFamily="var(--mono)"
        fontSize={11}
        fontWeight={500}
      >
        {text}
      </text>
    </g>
  );
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? month;
}
