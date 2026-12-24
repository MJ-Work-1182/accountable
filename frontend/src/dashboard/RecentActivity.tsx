import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { TimelineEntry } from "../api/types";
import { TYPE_ICONS } from "../forms/ActivityForm";
import { formatMoment } from "../lib/dates";
import styles from "./Dashboard.module.css";

const SHOWN = 6;

/** H8: the newest timeline entries, each linking to its contact or deal. */
export function RecentActivity({ entries, today }: { entries: TimelineEntry[]; today: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, SHOWN);
  return (
    <>
      <h2 className={styles.recentHeading}>Recent activity</h2>
      {entries.length === 0 ? (
        <p className={styles.paneEmpty}>Nothing logged yet.</p>
      ) : (
        <ul className={styles.recent} aria-label="Recent activity">
          {shown.map((entry) => {
            const kind = entry.kind === "activity" && entry.type ? entry.type : "stage";
            const Icon = kind === "stage" ? ArrowRight : TYPE_ICONS[kind];
            const about = entry.deal
              ? { to: `/deals/${entry.deal.id}`, name: entry.deal.name }
              : entry.contact
                ? { to: `/contacts/${entry.contact.id}`, name: entry.contact.name }
                : null;
            return (
              <li key={`${entry.kind}-${entry.id}`} className={styles.recentItem}>
                <span className={`${styles.dot} ${styles[`dot-${kind}`]}`}>
                  <Icon size={14} aria-hidden="true" />
                </span>
                <div>
                  <div>{entry.description}</div>
                  <div>
                    {about && (
                      <Link to={about.to} className={styles.link}>
                        {about.name}
                      </Link>
                    )}
                    <span className={styles.when}>{formatMoment(entry.at, today)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {entries.length > SHOWN && (
        <button type="button" className={`${styles.later} ${styles.more}`} onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${entries.length}`}
        </button>
      )}
    </>
  );
}
