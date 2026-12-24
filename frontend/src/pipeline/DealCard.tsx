import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { memo, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import type { DealRow } from "../api/types";
import { LateChip } from "../components/Chip";
import { cents } from "../lib/api";
import { formatShortDate } from "../lib/dates";
import { formatMoney } from "../lib/money";
import styles from "./Pipeline.module.css";

/**
 * What a card shows (P5, P6). Shared by the card in its column and the lifted copy that follows the pointer.
 * Memoised: during a drag dnd-kit re-renders every sortable card on each move, so the contents must be cheap to skip.
 */
export const CardBody = memo(function CardBody({ deal, today }: { deal: DealRow; today: string }) {
  return (
    <>
      <div className={styles.dealName}>
        <span>{deal.name}</span>
        {deal.late && <LateChip />}
      </div>
      <div className={styles.line}>{deal.organization_name}</div>
      <div className={styles.line}>{deal.main_contact_name ?? "No main contact"}</div>
      <div className={styles.foot}>
        <span className={styles.money}>{formatMoney(cents(deal.value))}</span>
        <span className={styles.small}>{formatShortDate(deal.close_date, today)}</span>
      </div>
      <div className={styles.meterRow}>
        <span className={styles.meter} aria-hidden="true">
          <span className={styles[`meter-${deal.stage}`]} style={{ width: `${deal.probability}%` }} />
        </span>
        <span className={styles.small}>{deal.probability}%</span>
      </div>
    </>
  );
});

/**
 * A list item holding the card itself, which is a button: Tab to it, Space to pick it up (P9), Enter or a click to open
 * the deal (P5). The button sits inside the item so the column stays a list a screen reader can count.
 */
export const DealCard = memo(function DealCard({ deal, today }: { deal: DealRow; today: string }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    listeners?.onKeyDown?.(event);
    if (!event.defaultPrevented && event.key === "Enter" && !isDragging) navigate(`/deals/${deal.id}`);
  }

  return (
    <li>
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onClick={() => navigate(`/deals/${deal.id}`)}
        aria-roledescription="deal card"
        data-deal-id={deal.id}
        className={`${styles.card} ${deal.late ? styles.late : ""} ${isDragging ? styles.slot : ""}`}
        style={{ transform: CSS.Translate.toString(transform), transition }}
      >
        <CardBody deal={deal} today={today} />
      </div>
    </li>
  );
});
