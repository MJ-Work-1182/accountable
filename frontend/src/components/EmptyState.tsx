import type { ReactNode } from "react";
import styles from "./States.module.css";

/** Empty states use Instrument Serif, one of its two places. */
export function EmptyState({
  text,
  children,
  compact = false,
}: {
  text: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`${styles.empty} ${compact ? styles.compact : ""}`}>
      <p className={styles.emptyText}>{text}</p>
      {children}
    </div>
  );
}
