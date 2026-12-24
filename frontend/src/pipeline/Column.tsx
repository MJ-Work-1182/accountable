import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { memo, useMemo } from "react";
import { STAGE_LABELS, isOpen, type DealRow, type Stage } from "../api/types";
import { useForms } from "../components/Forms";
import { formatMoney } from "../lib/money";
import { DealCard } from "./DealCard";
import styles from "./Pipeline.module.css";
import type { Totals } from "./totals";

export const columnId = (stage: Stage) => `column-${stage}`;

export const Column = memo(function Column({
  stage,
  deals,
  totals,
  today,
}: {
  stage: Stage;
  deals: DealRow[];
  totals: Totals;
  today: string;
}) {
  const { openForm } = useForms();
  const { setNodeRef } = useDroppable({ id: columnId(stage) });
  const ids = useMemo(() => deals.map((d) => d.id), [deals]);
  const label = STAGE_LABELS[stage];

  return (
    <section className={`${styles.column} ${styles[stage]}`} aria-label={label}>
      <header className={styles.columnHeader}>
        <div className={styles.nameRow}>
          <h2 className={styles.name}>{label}</h2>
          <span className={styles.count} aria-label={`${totals.count} deals`}>
            {totals.count}
          </span>
        </div>
        <div className={styles.value} data-testid={`${stage}-value`}>
          {formatMoney(totals.valueCents)}
        </div>
        <div className={styles.expected}>
          {isOpen(stage) && (
            <>
              Expected{" "}
              <span className={styles.figure} data-testid={`${stage}-expected`}>
                {formatMoney(totals.expectedCents)}
              </span>
            </>
          )}
        </div>
      </header>
      <button
        type="button"
        className={styles.addInColumn}
        onClick={() => openForm({ kind: "deal", defaults: { stage } })}
        aria-label={`Add deal in ${label}`}
      >
        <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
        Add deal
      </button>
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        <ol ref={setNodeRef} className={styles.cards} aria-label={`${label} deals`}>
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} today={today} />
          ))}
        </ol>
      </SortableContext>
    </section>
  );
});
