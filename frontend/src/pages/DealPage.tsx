import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { useDeal } from "../api/queries";
import { STAGE_LABELS, STAGES, isOpen, type DealRow, type Stage } from "../api/types";
import { LateChip, StageChip } from "../components/Chip";
import { useDelete } from "../components/ConfirmDelete";
import { useForms } from "../components/Forms";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { Money } from "../components/Money";
import { RecordNotFound } from "../components/NotFound";
import { Page } from "../components/Shell";
import ui from "../components/ui.module.css";
import { api, isNotFound } from "../lib/api";
import { formatDate } from "../lib/dates";
import { useToday } from "../lib/useToday";
import { closedMessage } from "../pipeline/messages";
import { Timeline } from "../timeline/Timeline";
import styles from "./RecordPage.module.css";
import { useRecordId } from "./useRecordId";

export function DealPage() {
  const id = useRecordId();
  const deal = useDeal(id ?? undefined);
  if (id === null || isNotFound(deal.error)) {
    return (
      <Page>
        <RecordNotFound kind="deal" />
      </Page>
    );
  }
  return (
    <Page>
      <Link to="/deals" className={styles.back} aria-label="Back to deals">
        <ChevronLeft size={15} aria-hidden="true" />
        Deals
      </Link>
      {deal.isError && <LoadFailed what="this deal" onRetry={() => deal.refetch()} />}
      {deal.data ? <DealView deal={deal.data} /> : !deal.isError && <Loading />}
    </Page>
  );
}

function DealView({ deal }: { deal: DealRow }) {
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = useToday();
  const [changing, setChanging] = useState(false);

  // R3: the stage can be changed right here, following S1.
  async function changeStage(stage: Stage) {
    if (stage === deal.stage || changing) return;
    setChanging(true);
    try {
      const saved = await api<DealRow>(`/deals/${deal.id}`, { method: "PATCH", body: { stage } });
      const message = closedMessage(
        {
          stage: saved.stage,
          probability: saved.probability,
          close_date: saved.close_date !== deal.close_date ? saved.close_date : undefined,
        },
        today,
      );
      toast.success(message ?? `Moved to ${STAGE_LABELS[saved.stage]}. Probability ${saved.probability}%.`);
    } catch (error) {
      toast.error(`Couldn't change the stage. ${error instanceof Error ? error.message : "Try again."}`);
    } finally {
      setChanging(false);
      await queryClient.invalidateQueries();
    }
  }

  return (
    <>
      <header className={ui.pageHeader}>
        <div className={styles.titleRow}>
          <h1 className={ui.pageTitle}>{deal.name}</h1>
          <StageChip stage={deal.stage} />
          {deal.late && <LateChip />}
        </div>
        <div className={ui.end}>
          <button type="button" className={ui.button} onClick={() => openForm({ kind: "deal", id: deal.id })}>
            <Pencil size={15} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            className={ui.button}
            onClick={() => askDelete({ kind: "deal", id: deal.id, onDeleted: () => navigate("/deals") })}
          >
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </button>
        </div>
      </header>
      <div className={styles.columns}>
        <section className={ui.panel} aria-label="Details">
          <h2 className={ui.panelHeading}>Details</h2>
          <dl className={styles.details}>
            <dt>Organization</dt>
            <dd>
              <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
            </dd>
            <dt>Main contact</dt>
            <dd>
              {deal.main_contact_id ? (
                <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
              ) : (
                <span className={ui.muted}>None</span>
              )}
            </dd>
            <dt>
              <label htmlFor="deal-page-stage">Stage</label>
            </dt>
            <dd>
              <select
                id="deal-page-stage"
                className={`${ui.input} ${styles.stageSelect}`}
                value={deal.stage}
                disabled={changing}
                onChange={(event) => changeStage(event.target.value as Stage)}
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            </dd>
            <dt>Value</dt>
            <dd>
              <Money dollars={deal.value} />
            </dd>
            <dt>Probability</dt>
            <dd className="mono">{deal.probability}%</dd>
            <dt>Expected</dt>
            <dd>
              {isOpen(deal.stage) && deal.expected !== null ? (
                <Money dollars={deal.expected} />
              ) : (
                <span className={ui.muted}>Closed deal</span>
              )}
            </dd>
            <dt>Close date</dt>
            <dd>
              <span className="mono">{formatDate(deal.close_date)}</span> {deal.late && <LateChip />}
            </dd>
          </dl>
        </section>
        <div className={ui.panel}>
          <Timeline kind="deal" id={deal.id} />
        </div>
      </div>
    </>
  );
}
