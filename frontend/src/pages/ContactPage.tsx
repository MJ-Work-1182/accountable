import { ChevronLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { useContact } from "../api/queries";
import type { Contact } from "../api/types";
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
import { Timeline } from "../timeline/Timeline";
import styles from "./RecordPage.module.css";
import { useRecordId } from "./useRecordId";

export function ContactPage() {
  const id = useRecordId();
  const contact = useContact(id ?? undefined);
  if (id === null || isNotFound(contact.error)) {
    return (
      <Page>
        <RecordNotFound kind="contact" />
      </Page>
    );
  }
  return (
    <Page>
      <Link to="/contacts" className={styles.back} aria-label="Back to contacts">
        <ChevronLeft size={15} aria-hidden="true" />
        Contacts
      </Link>
      {contact.isError && <LoadFailed what="this contact" onRetry={() => contact.refetch()} />}
      {contact.data ? <ContactView contact={contact.data} /> : !contact.isError && <Loading />}
    </Page>
  );
}

function ContactView({ contact }: { contact: Contact }) {
  const { openForm } = useForms();
  const { askDelete } = useDelete();
  const navigate = useNavigate();

  return (
    <>
      <header className={ui.pageHeader}>
        <div className={styles.titleRow}>
          <h1 className={ui.pageTitle}>{contact.name}</h1>
          <StatusChip status={contact.status} />
        </div>
        <div className={ui.end}>
          <button type="button" className={ui.button} onClick={() => openForm({ kind: "contact", id: contact.id })}>
            <Pencil size={15} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            className={ui.button}
            onClick={() => askDelete({ kind: "contact", id: contact.id, onDeleted: () => navigate("/contacts") })}
          >
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </button>
        </div>
      </header>
      <div className={styles.columns}>
        <div className={styles.side}>
          <section className={ui.panel} aria-label="Details">
            <h2 className={ui.panelHeading}>Details</h2>
            <dl className={styles.details}>
              <dt>Organization</dt>
              <dd>
                {contact.organization_id ? (
                  <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                ) : (
                  <span className={ui.muted}>None</span>
                )}
              </dd>
              <dt>Job title</dt>
              <dd>{contact.job_title ?? <span className={ui.muted}>None</span>}</dd>
              <dt>Email</dt>
              <dd>
                {contact.email ? (
                  <a href={`mailto:${contact.email}`}>{contact.email}</a>
                ) : (
                  <span className={ui.muted}>None</span>
                )}
              </dd>
              <dt>Phone</dt>
              <dd className="mono">{contact.phone ?? <span className={ui.muted}>None</span>}</dd>
            </dl>
          </section>
          <section className={ui.panel} aria-label="Deals">
            <div className={styles.listHeader}>
              <h2 className={ui.panelHeading}>Deals</h2>
              {contact.organization_id && (
                <button
                  type="button"
                  className={`${ui.button} ${ui.small}`}
                  onClick={() =>
                    openForm({
                      kind: "deal",
                      defaults: { organization_id: contact.organization_id!, main_contact_id: contact.id },
                    })
                  }
                >
                  <Plus size={14} aria-hidden="true" />
                  Add deal
                </button>
              )}
            </div>
            {contact.deals.length === 0 ? (
              <EmptyState text="Not the main contact on any deal." compact />
            ) : (
              <ul className={styles.list}>
                {contact.deals.map((deal) => (
                  <li key={deal.id}>
                    <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
                    <span className={styles.end}>
                      <Money dollars={deal.value} />
                    </span>
                    <span className={styles.sub}>{deal.organization_name}</span>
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
        <div className={ui.panel}>
          <Timeline kind="contact" id={contact.id} />
        </div>
      </div>
    </>
  );
}
