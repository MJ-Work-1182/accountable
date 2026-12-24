import { Plus } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { useDeals } from "../api/queries";
import { STAGE_LABELS, STAGES, type DealRow } from "../api/types";
import { LateChip, StageChip } from "../components/Chip";
import { useDelete } from "../components/ConfirmDelete";
import { DataTable, type TableColumn } from "../components/DataTable";
import tableStyles from "../components/DataTable.module.css";
import { useForms } from "../components/Forms";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { Money } from "../components/Money";
import { Page } from "../components/Shell";
import ui from "../components/ui.module.css";
import { cents } from "../lib/api";
import { formatDate } from "../lib/dates";
import { makeHaystacks } from "../lib/search";

const columns: TableColumn<DealRow>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (d) => d.name,
    cell: (d) => (
      <Link to={`/deals/${d.id}`} className={tableStyles.name} onClick={(event) => event.stopPropagation()}>
        {d.name}
      </Link>
    ),
  },
  {
    id: "organization",
    header: "Organization",
    sortValue: (d) => d.organization_name,
    cell: (d) => d.organization_name,
  },
  {
    id: "main_contact",
    header: "Main contact",
    sortValue: (d) => d.main_contact_name,
    cell: (d) => d.main_contact_name,
  },
  // The Stage column sorts in pipeline order.
  {
    id: "stage",
    header: "Stage",
    sortValue: (d) => STAGES.indexOf(d.stage),
    cell: (d) => <StageChip stage={d.stage} />,
  },
  {
    id: "value",
    header: "Value",
    align: "right",
    sortValue: (d) => cents(d.value),
    cell: (d) => <Money dollars={d.value} />,
  },
  {
    id: "probability",
    header: "Probability",
    align: "right",
    sortValue: (d) => d.probability,
    cell: (d) => `${d.probability}%`,
  },
  {
    id: "expected",
    header: "Expected revenue",
    align: "right",
    sortValue: (d) => (d.expected === null ? null : cents(d.expected)),
    cell: (d) => (d.expected === null ? null : <Money dollars={d.expected} />),
  },
  {
    id: "close_date",
    header: "Close date",
    align: "right",
    sortValue: (d) => d.close_date,
    cell: (d) => (
      <span className={tableStyles.dateCell}>
        {d.late && <LateChip />}
        {formatDate(d.close_date)}
      </span>
    ),
  },
];

export function DealsPage() {
  const deals = useDeals();
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const rows = deals.data;
  const searchText = useMemo(
    () => makeHaystacks(rows ?? [], (d) => [d.name, d.organization_name, d.main_contact_name, STAGE_LABELS[d.stage]]),
    [rows],
  );

  return (
    <Page>
      <header className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Deals</h1>
        <div className={ui.end}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => openForm({ kind: "deal" })}>
            <Plus size={16} aria-hidden="true" />
            Add deal
          </button>
        </div>
      </header>
      {deals.isError && <LoadFailed what="the deals" onRetry={() => deals.refetch()} />}
      {rows ? (
        <DataTable
          rows={rows}
          columns={columns}
          searchText={searchText}
          defaultSort={{ id: "close_date", desc: false }}
          noun={{ one: "deal", many: "deals" }}
          rowHref={(d) => `/deals/${d.id}`}
          rowLabel={(d) => d.name}
          onAdd={() => openForm({ kind: "deal" })}
          onEdit={(d) => openForm({ kind: "deal", id: d.id })}
          onDelete={(d) => askDelete({ kind: "deal", id: d.id })}
        />
      ) : (
        !deals.isError && <Loading />
      )}
    </Page>
  );
}
