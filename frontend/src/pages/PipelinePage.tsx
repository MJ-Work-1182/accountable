import { Plus } from "lucide-react";
import { useMemo } from "react";
import { useMeta, usePipeline } from "../api/queries";
import type { Stage } from "../api/types";
import { useForms } from "../components/Forms";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { Page } from "../components/Shell";
import ui from "../components/ui.module.css";
import { formatMoney } from "../lib/money";
import { useToday } from "../lib/useToday";
import { Board } from "../pipeline/Board";
import styles from "../pipeline/Pipeline.module.css";
import { boardTotals } from "../pipeline/totals";

export function PipelinePage() {
  const pipeline = usePipeline();
  const meta = useMeta();
  const today = useToday();
  const { openForm } = useForms();
  const usual = useMemo(
    () =>
      meta.data
        ? (Object.fromEntries(meta.data.stages.map((s) => [s.key, s.probability])) as Record<Stage, number>)
        : null,
    [meta.data],
  );
  const totals = pipeline.data ? boardTotals(pipeline.data.columns) : null;
  const failed = pipeline.isError || meta.isError;

  return (
    <Page className={styles.page}>
      <header className={styles.header}>
        <h1 className={ui.pageTitle}>Pipeline</h1>
        {totals && (
          <>
            <span className={styles.total}>
              Open pipeline
              <span className={styles.figure} data-testid="open-pipeline">
                {formatMoney(totals.valueCents)}
              </span>
            </span>
            <span className={styles.total}>
              Expected revenue
              <span className={styles.figure} data-testid="expected-revenue">
                {formatMoney(totals.expectedCents)}
              </span>
            </span>
          </>
        )}
        <button
          type="button"
          className={`${ui.button} ${ui.primary} ${styles.add}`}
          onClick={() => openForm({ kind: "deal" })}
        >
          <Plus size={16} aria-hidden="true" />
          Add deal
        </button>
      </header>
      {failed ? (
        <LoadFailed
          what="the pipeline"
          onRetry={() => {
            if (pipeline.isError) void pipeline.refetch();
            if (meta.isError) void meta.refetch();
          }}
        />
      ) : pipeline.data && usual ? (
        <Board board={pipeline.data.columns} usual={usual} today={today} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}
