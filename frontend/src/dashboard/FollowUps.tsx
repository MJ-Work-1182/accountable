import { useState } from "react";
import { Link } from "react-router";
import type { FollowUp } from "../api/types";
import { formatShortDate } from "../lib/dates";
import styles from "./Dashboard.module.css";

type Groups = { overdue: FollowUp[]; upcoming: FollowUp[]; later: FollowUp[] };

/** H7: overdue first, then the next 7 days, then a folded "Later" group. */
export function FollowUps({ groups, today, onTick }: { groups: Groups; today: string; onTick: (item: FollowUp) => void }) {
  const [showLater, setShowLater] = useState(false);
  const nothingDue = groups.overdue.length === 0 && groups.upcoming.length === 0;
  return (
    <>
      {nothingDue && <p className={styles.paneEmpty}>No follow-ups due.</p>}
      {groups.overdue.length > 0 && (
        <Group title="Overdue" items={groups.overdue} late today={today} onTick={onTick} />
      )}
      {groups.upcoming.length > 0 && <Group title="Next 7 days" items={groups.upcoming} today={today} onTick={onTick} />}
      {groups.later.length > 0 && (
        <>
          <button type="button" className={styles.later} aria-expanded={showLater} onClick={() => setShowLater((v) => !v)}>
            Later ({groups.later.length})
          </button>
          {showLater && <List items={groups.later} today={today} onTick={onTick} label="Later" />}
        </>
      )}
    </>
  );
}

function Group({ title, items, late = false, today, onTick }: { title: string; items: FollowUp[]; late?: boolean; today: string; onTick: (item: FollowUp) => void }) {
  return (
    <>
      <div className={`${styles.group} ${late ? styles.overdue : ""}`}>
        <span>{title}</span>
        <span className={styles.count}>{items.length}</span>
      </div>
      <List items={items} late={late} today={today} onTick={onTick} label={title} />
    </>
  );
}

function List({ items, late = false, today, onTick, label }: { items: FollowUp[]; late?: boolean; today: string; onTick: (item: FollowUp) => void; label: string }) {
  return (
    <ul className={styles.followUps} aria-label={label}>
      {items.map((item) => {
        const about = item.deal ? { to: `/deals/${item.deal.id}`, name: item.deal.name } : item.contact ? { to: `/contacts/${item.contact.id}`, name: item.contact.name } : null;
        return (
          <li key={item.id} className={`${styles.followUp} ${late ? styles.late : ""}`}>
            <input type="checkbox" aria-label={`Mark done: ${item.description}`} onChange={() => onTick(item)} />
            <div>
              <div className={styles.followUpText}>{item.description}</div>
              {about && (
                <Link to={about.to} className={styles.link}>
                  {about.name}
                </Link>
              )}
            </div>
            <span className={styles.followUpDate}>{formatShortDate(item.follow_up_date, today)}</span>
          </li>
        );
      })}
    </ul>
  );
}
