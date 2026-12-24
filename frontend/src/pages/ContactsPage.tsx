import { Plus } from "lucide-react";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { useContacts } from "../api/queries";
import { STATUS_LABELS, STATUSES, type ContactRow, type Status } from "../api/types";
import { StatusChip } from "../components/Chip";
import { useDelete } from "../components/ConfirmDelete";
import { DataTable, type TableColumn } from "../components/DataTable";
import tableStyles from "../components/DataTable.module.css";
import { useForms } from "../components/Forms";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { Page } from "../components/Shell";
import ui from "../components/ui.module.css";
import { formatDate, localDateOf } from "../lib/dates";
import { makeHaystacks } from "../lib/search";

const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 };

const columns: TableColumn<ContactRow>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (c) => c.name,
    cell: (c) => (
      <Link to={`/contacts/${c.id}`} className={tableStyles.name} onClick={(event) => event.stopPropagation()}>
        {c.name}
      </Link>
    ),
  },
  {
    id: "status",
    header: "Status",
    sortValue: (c) => STATUS_ORDER[c.status],
    cell: (c) => <StatusChip status={c.status} />,
  },
  {
    id: "organization",
    header: "Organization",
    sortValue: (c) => c.organization_name,
    cell: (c) => c.organization_name,
  },
  { id: "job_title", header: "Job title", sortValue: (c) => c.job_title, cell: (c) => c.job_title },
  {
    id: "email",
    header: "Email",
    sortValue: (c) => c.email,
    cell: (c) =>
      c.email ? (
        <span className="truncate" title={c.email}>
          {c.email}
        </span>
      ) : null,
  },
  {
    id: "phone",
    header: "Phone",
    sortValue: (c) => c.phone,
    cell: (c) => (c.phone ? <span className="mono">{c.phone}</span> : null),
  },
  {
    id: "last_activity",
    header: "Last activity",
    align: "right",
    sortValue: (c) => c.last_activity,
    cell: (c) => (c.last_activity ? formatDate(localDateOf(c.last_activity)) : null),
  },
];

export function ContactsPage() {
  const contacts = useContacts();
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const [params, setParams] = useSearchParams();
  const status = (STATUSES as string[]).includes(params.get("status") ?? "") ? (params.get("status") as Status) : null;
  const all = contacts.data;
  const rows = useMemo(() => (all && status ? all.filter((c) => c.status === status) : all), [all, status]);
  const searchText = useMemo(
    () =>
      makeHaystacks(all ?? [], (c) => [
        c.name,
        STATUS_LABELS[c.status],
        c.organization_name,
        c.job_title,
        c.email,
        c.phone,
      ]),
    [all],
  );
  const counts = useMemo(() => {
    const result: Record<string, number> = { all: all?.length ?? 0, lead: 0, qualified: 0, customer: 0 };
    for (const c of all ?? []) result[c.status] += 1;
    return result;
  }, [all]);

  const setStatus = (next: Status | null) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next) updated.set("status", next);
      else updated.delete("status");
      updated.delete("page");
      return updated;
    });

  // T6: All, Lead, Qualified, Customer, each with its count. Works together with search.
  const filters = (
    <div className={ui.segments} role="group" aria-label="Status">
      {([null, ...STATUSES] as (Status | null)[]).map((s) => (
        <button
          key={s ?? "all"}
          type="button"
          className={ui.segment}
          aria-pressed={status === s}
          onClick={() => setStatus(s)}
        >
          {s ? STATUS_LABELS[s] : "All"}
          <span className={ui.count}>{counts[s ?? "all"]}</span>
        </button>
      ))}
    </div>
  );

  return (
    <Page>
      <header className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Contacts</h1>
        <div className={ui.end}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => openForm({ kind: "contact" })}>
            <Plus size={16} aria-hidden="true" />
            Add contact
          </button>
        </div>
      </header>
      {contacts.isError && <LoadFailed what="the contacts" onRetry={() => contacts.refetch()} />}
      {rows ? (
        <DataTable
          rows={rows}
          columns={columns}
          searchText={searchText}
          defaultSort={{ id: "name", desc: false }}
          noun={{ one: "contact", many: "contacts" }}
          rowHref={(c) => `/contacts/${c.id}`}
          rowLabel={(c) => c.name}
          onAdd={() => openForm({ kind: "contact" })}
          onEdit={(c) => openForm({ kind: "contact", id: c.id })}
          onDelete={(c) => askDelete({ kind: "contact", id: c.id })}
          filters={filters}
          filtered={status !== null}
        />
      ) : (
        !contacts.isError && <Loading />
      )}
    </Page>
  );
}
