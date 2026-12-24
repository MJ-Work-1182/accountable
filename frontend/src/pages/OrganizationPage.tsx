import { ChevronLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { useOrganization } from "../api/queries";
import type { Organization } from "../api/types";
import { LateChip, StageChip, StatusChip } from "../components/Chip";
import { useDelete } from "../components/ConfirmDelete";
import { EmptyState } from "../components/EmptyState";
import { useForms } from "../components/Forms";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { Money } from "../components/Money";
import { RecordNotFound } from "../components/NotFound";
import { Page } from "../components/Shell";
import ui from "../components/ui.module.css";
import { isNotFound } from "../lib/api";
import { formatDate } from "../lib/dates";
import { WebsiteLink } from "./OrganizationsPage";
import styles from "./RecordPage.module.css";
import { useRecordId } from "./useRecordId";

export function OrganizationPage() {
  const id = useRecordId();
  const organization = useOrganization(id ?? undefined);
  if (id === null || isNotFound(organization.error)) {
    return (
      <Page>
        <RecordNotFound kind="organization" />
      </Page>
    );
  }
  return (
    <Page>
      <Link to="/organizations" className={styles.back} aria-label="Back to organizations">
        <ChevronLeft size={15} aria-hidden="true" />
        Organizations
      </Link>
      {organization.isError && <LoadFailed what="this organization" onRetry={() => organization.refetch()} />}
      {organization.data ? <OrganizationView org={organization.data} /> : !organization.isError && <Loading />}
    </Page>
  );
}

function OrganizationView({ org }: { org: Organization }) {
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const navigate = useNavigate();

  return (
    <>
      <header className={ui.pageHeader}>
        <div className={styles.titleRow}>
          <h1 className={ui.pageTitle}>{org.name}</h1>
        </div>
        <div className={ui.end}>
          <button type="button" className={ui.button} onClick={() => openForm({ kind: "organization", id: org.id })}>
            <Pencil size={15} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            className={ui.button}
            onClick={() => askDelete({ kind: "organization", id: org.id, onDeleted: () => navigate("/organizations") })}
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
            <dt>Website</dt>
            <dd>{org.website ? <WebsiteLink url={org.website} /> : <span className={ui.muted}>None</span>}</dd>
            <dt>Industry</dt>
            <dd>{org.industry ?? <span className={ui.muted}>None</span>}</dd>
            <dt>Open deals</dt>
            <dd className="mono">{org.open_deal_count}</dd>
            <dt>Open value</dt>
            <dd>
              <Money dollars={org.open_value} />
            </dd>
          </dl>
          {org.notes && <p className={styles.notes}>{org.notes}</p>}
        </section>
        <div className={styles.rightStack}>
          <section className={ui.panel} aria-label="Contacts">
            <div className={styles.listHeader}>
              <h2 className={ui.panelHeading}>Contacts</h2>
              <button
                type="button"
                className={`${ui.button} ${ui.small}`}
                onClick={() => openForm({ kind: "contact", defaults: { organization_id: org.id } })}
              >
                <Plus size={14} aria-hidden="true" />
                Add contact
              </button>
            </div>
            {org.contacts.length === 0 ? (
              <EmptyState text="No contacts here yet." compact />
            ) : (
              <ul className={styles.list}>
                {org.contacts.map((contact) => (
                  <li key={contact.id}>
                    <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
                    <span className={styles.end}>
                      <StatusChip status={contact.status} />
                    </span>
                    <span className={styles.sub}>{contact.job_title}</span>
                    <span className={`${styles.end} ${styles.sub}`}>{contact.email}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={ui.panel} aria-label="Deals">
            <div className={styles.listHeader}>
              <h2 className={ui.panelHeading}>Deals</h2>
              <button
                type="button"
                className={`${ui.button} ${ui.small}`}
                onClick={() => openForm({ kind: "deal", defaults: { organization_id: org.id } })}
              >
                <Plus size={14} aria-hidden="true" />
                Add deal
              </button>
            </div>
            {org.deals.length === 0 ? (
              <EmptyState text="No deals with them yet." compact />
            ) : (
              <ul className={styles.list}>
                {org.deals.map((deal) => (
                  <li key={deal.id}>
                    <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
                    <span className={styles.end}>
                      <Money dollars={deal.value} />
                    </span>
                    <span />
                    <span className={styles.end}>
                      {deal.late && <LateChip />}
                      <StageChip stage={deal.stage} />
                      <span className="mono">{formatDate(deal.close_date)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
