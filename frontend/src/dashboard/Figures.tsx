import { Link } from "react-router";
import type { Dashboard } from "../api/types";
import { cents } from "../lib/api";
import { formatMoney } from "../lib/money";
import styles from "./Dashboard.module.css";

/** H2: four headline figures, each linking to where the detail lives. */
export function Figures({ figures }: { figures: Dashboard["figures"] }) {
  const items = [
    {
      label: "Revenue won, last 12 months",
      value: formatMoney(cents(figures.revenue_won.value)),
      note: (
        <>
          This month <span className={styles.m}>{formatMoney(cents(figures.revenue_won.this_month))}</span>
        </>
      ),
      to: "/deals?sort=-close_date",
    },
    {
      label: "Deals won, last 12 months",
      value: String(figures.deals_won.count),
      note: (
        <>
          This month <span className={styles.m}>{figures.deals_won.this_month}</span>
        </>
      ),
      to: "/deals?sort=-close_date",
    },
    {
      label: "Open pipeline",
      value: formatMoney(cents(figures.open_pipeline.value)),
      note: (
        <>
          <span className={styles.m}>{figures.open_pipeline.count}</span> open{" "}
          {figures.open_pipeline.count === 1 ? "deal" : "deals"}
        </>
      ),
      to: "/pipeline",
    },
    {
      label: "Expected revenue",
      value: formatMoney(cents(figures.expected.value)),
      note:
        figures.expected.share === null ? (
          <>No open deals yet</>
        ) : (
          <>
            <span className={styles.m}>{figures.expected.share}%</span> of the open pipeline
          </>
        ),
      to: "/pipeline",
    },
  ];
  return (
    <section className={`${styles.panel} ${styles.figures}`} aria-label="Headline figures">
      {items.map((item) => (
        <Link key={item.label} to={item.to} className={styles.figure}>
          <div className={styles.figureLabel}>{item.label}</div>
          <div className={styles.figureValue}>{item.value}</div>
          <div className={styles.figureNote}>{item.note}</div>
        </Link>
      ))}
    </section>
  );
}
