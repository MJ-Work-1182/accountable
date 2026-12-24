import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./Dashboard.module.css";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overdue: number;
  upcoming: number;
  children: ReactNode;
};

/** H7a: the right pane, folding to an 84px strip that still shows what's due. */
export function SidePane({ open, onOpenChange, overdue, upcoming, children }: Props) {
  const hideRef = useRef<HTMLButtonElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  // Focus follows the button the person pressed to the one that undoes it.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (open ? hideRef : showRef).current?.focus();
  }, [open]);

  const toggle = (next: boolean) => {
    moved.current = true;
    onOpenChange(next);
  };

  return (
    <aside className={`${styles.pane} ${open ? "" : styles.folded}`} aria-label="Follow-ups and recent activity">
      {open ? (
        <div className={styles.paneOpen}>
          <div className={styles.paneTop}>
            <h2>Follow-ups</h2>
            {overdue > 0 && <span className={styles.overdueChip}>{overdue} overdue</span>}
            <button
              ref={hideRef}
              type="button"
              className={styles.toggle}
              aria-expanded="true"
              aria-label="Hide follow-ups"
              title="Hide follow-ups"
              onClick={() => toggle(false)}
            >
              <PanelRightClose size={18} aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      ) : (
        <div className={styles.strip}>
          <button
            ref={showRef}
            type="button"
            className={styles.toggle}
            aria-expanded="false"
            aria-label="Show follow-ups"
            title="Show follow-ups"
            onClick={() => toggle(true)}
          >
            <PanelRightOpen size={18} aria-hidden="true" />
          </button>
          <span className={styles.badge} data-testid="strip-overdue" title={`${overdue} overdue`}>
            {overdue}
          </span>
          <span className={styles.badgeLabel}>overdue</span>
          <span
            className={`${styles.badge} ${styles.soon}`}
            data-testid="strip-upcoming"
            title={`${upcoming} in the next 7 days`}
          >
            {upcoming}
          </span>
          <span className={styles.badgeLabel}>next 7 days</span>
          <span className={styles.vertical} aria-hidden="true">
            Follow-ups
          </span>
        </div>
      )}
    </aside>
  );
}
