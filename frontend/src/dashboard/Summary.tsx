import { greeting, summaryParts } from "../lib/greeting";
import styles from "./Dashboard.module.css";

/** H1: a greeting for the time of day and what needs attention. */
export function Summary({ overdue, late }: { overdue: number; late: number }) {
  const parts = summaryParts(overdue, late);
  return (
    <p className={styles.greeting} data-testid="summary">
      {greeting(new Date().getHours())}{" "}
      {parts.map((part, i) =>
        part.alert ? (
          <span key={i} className={styles.alert}>
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  );
}
