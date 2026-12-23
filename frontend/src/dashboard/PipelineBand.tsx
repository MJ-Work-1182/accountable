import { Link } from "react-router";
import { STAGE_LABELS, type Dashboard } from "../api/types";
import { cents } from "../lib/api";
import { formatMoney } from "../lib/money";
import styles from "./Dashboard.module.css";

/** H5: the open stages as one bar sized by value, with a key. Links to the Pipeline. */
export function PipelineBand({ band }: { band: Dashboard["band"] }) {
  const total = band.reduce((sum, b) => sum + cents(b.value), 0);
  const count = band.reduce((sum, b) => sum + b.count, 0);
  const summary = band.map((b) => `${STAGE_LABELS[b.stage]} ${formatMoney(cents(b.value))}`).join(", ");
  return (
    <section className={`${styles.panel} ${styles.band}`} aria-label="Open pipeline">
      <div className={styles.panelHead}>
        <h2>Open pipeline</h2>
        <span className={styles.sub}>
          {formatMoney(total)} across {count} {count === 1 ? "deal" : "deals"}
        </span>
      </div>
      {total === 0 ? (
        <p className={styles.empty}>
          No open deals right now. <Link to="/pipeline">Open the pipeline</Link>
        </p>
      ) : (
        <>
          <Link to="/pipeline" className={styles.stack} aria-label={`Open the pipeline. ${summary}.`}>
            {band
              .filter((b) => b.value > 0)
              .map((b) => (
                <span
                  key={b.stage}
                  className={styles[`fill-${b.stage}`]}
                  style={{ flex: cents(b.value) }}
                  title={`${STAGE_LABELS[b.stage]}: ${formatMoney(cents(b.value))}`}
                />
              ))}
          </Link>
          <div className={styles.keys}>
            {band.map((b) => (
              <div key={b.stage}>
                <div className={styles.keyName}>
                  <i className={`${styles.swatch} ${styles[`fill-${b.stage}`]}`} />
                  {STAGE_LABELS[b.stage]}
                </div>
                <div className={styles.keyValue}>{formatMoney(cents(b.value))}</div>
                <div className={styles.keyNote}>
                  {b.count} {b.count === 1 ? "deal" : "deals"}, expected {formatMoney(cents(b.expected))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
