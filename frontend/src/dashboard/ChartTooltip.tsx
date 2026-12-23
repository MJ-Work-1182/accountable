import type { ReactNode } from "react";
import styles from "./Dashboard.module.css";

export function ChartTooltip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.tooltip}>
      <strong>{title}</strong>
      {children}
    </div>
  );
}
