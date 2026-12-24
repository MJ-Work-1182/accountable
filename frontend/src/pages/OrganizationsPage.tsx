import { Plus } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { useOrganizations } from "../api/queries";
import type { OrganizationRow } from "../api/types";
import { useDelete } from "../components/ConfirmDelete";
import { DataTable, type TableColumn } from "../components/DataTable";
import tableStyles from "../components/DataTable.module.css";
import { useForms } from "../components/Forms";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { Money } from "../components/Money";
import { Page } from "../components/Shell";
import ui from "../components/ui.module.css";
import { cents } from "../lib/api";
import { makeHaystacks } from "../lib/search";

export function WebsiteLink({ url, truncate = false }: { url: string; truncate?: boolean }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={truncate ? "truncate" : undefined}
      title={truncate ? url : undefined}
      onClick={(event) => event.stopPropagation()}
    >
      {url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
    </a>
  );
}

const columns: TableColumn<OrganizationRow>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (o) => o.name,
    cell: (o) => (
      <Link to={`/organizations/${o.id}`} className={tableStyles.name} onClick={(event) => event.stopPropagation()}>
        {o.name}
      </Link>
    ),
  },
  { id: "industry", header: "Industry", sortValue: (o) => o.industry, cell: (o) => o.industry },
  {
    id: "website",
    header: "Website",
    sortValue: (o) => o.website,
    cell: (o) => (o.website ? <WebsiteLink url={o.website} truncate /> : null),
  },
  {
    id: "contacts",
    header: "Contacts",
    align: "right",
    sortValue: (o) => o.contact_count,
    cell: (o) => o.contact_count,
  },
  {
    id: "open_deals",
    header: "Open deals",
    align: "right",
    sortValue: (o) => o.open_deal_count,
    cell: (o) => o.open_deal_count,
  },
  {
    id: "open_value",
    header: "Open value",
    align: "right",
    sortValue: (o) => cents(o.open_value),
    cell: (o) => <Money dollars={o.open_value} />,
  },
];

export function OrganizationsPage() {
  const organizations = useOrganizations();
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const rows = organizations.data;
  const searchText = useMemo(() => makeHaystacks(rows ?? [], (o) => [o.name, o.industry, o.website, o.notes]), [rows]);

  return (
    <Page>
      <header className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Organizations</h1>
        <div className={ui.end}>
          <button
            type="button"
            className={`${ui.button} ${ui.primary}`}
            onClick={() => openForm({ kind: "organization" })}
          >
            <Plus size={16} aria-hidden="true" />
            Add organization
          </button>
        </div>
      </header>
      {organizations.isError && <LoadFailed what="the organizations" onRetry={() => organizations.refetch()} />}
      {rows ? (
        <DataTable
          rows={rows}
          columns={columns}
          searchText={searchText}
          defaultSort={{ id: "name", desc: false }}
          noun={{ one: "organization", many: "organizations" }}
          rowHref={(o) => `/organizations/${o.id}`}
          rowLabel={(o) => o.name}
          onAdd={() => openForm({ kind: "organization" })}
          onEdit={(o) => openForm({ kind: "organization", id: o.id })}
          onDelete={(o) => askDelete({ kind: "organization", id: o.id })}
        />
      ) : (
        !organizations.isError && <Loading />
      )}
    </Page>
  );
}
