import { ArrowRight, Pencil, Trash2 } from "lucide-react";
import { memo, useState } from "react";
import { Link } from "react-router";
import { TYPE_LABELS, type TimelineEntry as Entry } from "../api/types";
import { useDelete } from "../components/ConfirmDelete";
import { useForms } from "../components/Forms";
import ui from "../components/ui.module.css";
import { TYPE_ICONS } from "../forms/ActivityForm";
import { formatDate, formatMoment, localDateOf } from "../lib/dates";
import { FollowUpChip } from "./FollowUpChip";
import styles from "./Timeline.module.css";

type Props = {
  entry: Entry;
  today: string;
  showDeal: boolean;
  onTick: (entry: Entry, done: boolean) => Promise<void>;
};

/** One entry: its type, when it happened, what happened, any follow-up, and the deal it came from. */
export const TimelineEntry = memo(function TimelineEntry({ entry, today, showDeal, onTick }: Props) {
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const isActivity = entry.kind === "activity" && entry.type;
  const Icon = isActivity ? TYPE_ICONS[entry.type!] : ArrowRight;
  const typeLabel = isActivity ? TYPE_LABELS[entry.type!] : "Stage change";
  // The tick shows at once, before the save comes back.
  const [ticking, setTicking] = useState<boolean | null>(null);
  const done = ticking ?? entry.follow_up_done;
  const tick = (value: boolean) => {
    setTicking(value);
    void onTick(entry, value).finally(() => setTicking(null));
  };

  return (
    <li className={styles.entry}>
      <span className={`${styles.icon} ${styles[isActivity ? entry.type! : "stage"]}`} title={typeLabel}>
        <Icon size={15} aria-hidden="true" />
        <span className="visually-hidden">{typeLabel}</span>
      </span>
      <div>
        <p className={styles.description}>{entry.description}</p>
        <div className={styles.meta}>
          <time className={styles.when} dateTime={entry.at}>
            {formatMoment(entry.at, today)}
          </time>
          {showDeal && entry.deal && (
            <span>
              from <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
            </span>
          )}
          {entry.follow_up_date && (
            <>
              <FollowUpChip date={entry.follow_up_date} done={done} today={today} />
              <label className={styles.tick}>
                <input
                  type="checkbox"
                  checked={done}
                  aria-label={`${done ? "Done" : "Mark done"}: ${entry.description}`}
                  onChange={(event) => tick(event.target.checked)}
                />
                {done ? "Done" : "Mark done"}
              </label>
            </>
          )}
        </div>
      </div>
      {entry.editable ? (
        <div className={styles.entryActions}>
          <button
            type="button"
            className={ui.iconButton}
            aria-label={`Edit ${typeLabel.toLowerCase()}: ${entry.description}`}
            onClick={() => openForm({ kind: "activity", entry })}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`${ui.iconButton} ${ui.dangerIcon}`}
            aria-label={`Delete ${typeLabel.toLowerCase()}: ${entry.description}`}
            onClick={() =>
              askDelete({
                kind: "activity",
                id: entry.id,
                message: `Delete this ${typeLabel.toLowerCase()} from ${formatDate(localDateOf(entry.at))}? This can't be undone.`,
              })
            }
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <span />
      )}
    </li>
  );
});
