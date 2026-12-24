// Records shaped as the backend sends them, for the pipeline, form and component tests.
import type { ContactRow, DealRow, Meta, OrganizationRow, Pipeline, Stage, TimelineEntry } from "../api/types";

export const TODAY = "2026-12-22";

export const meta: Meta = {
  stages: [
    { key: "new", label: "New", probability: 10 },
    { key: "qualified", label: "Qualified", probability: 25 },
    { key: "proposal", label: "Proposal", probability: 50 },
    { key: "negotiation", label: "Negotiation", probability: 75 },
    { key: "won", label: "Won", probability: 100 },
    { key: "lost", label: "Lost", probability: 0 },
  ],
  statuses: ["lead", "qualified", "customer"],
  activity_types: ["note", "call", "email"],
  today: TODAY,
};

export const USUAL: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export function makeOrganization(id: number, name: string, extra: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id,
    name,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    ...extra,
  };
}

export function makeContact(id: number, name: string, organization: OrganizationRow | null): ContactRow {
  return {
    id,
    name,
    status: "lead",
    organization_id: organization?.id ?? null,
    organization_name: organization?.name ?? null,
    job_title: null,
    email: null,
    phone: null,
    last_activity: null,
  };
}

export function makeDeal(id: number, name: string, extra: Partial<DealRow> = {}): DealRow {
  const stage = extra.stage ?? "new";
  return {
    id,
    name,
    organization_id: 1,
    organization_name: "Northwind Traders",
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 1000,
    probability: USUAL[stage],
    expected: 100,
    close_date: "2027-02-01",
    late: false,
    position: 0,
    created_at: "2026-12-01T10:00:00Z",
    ...extra,
  };
}

/** A board with the given deals, numbered by their place in each column. */
export function makePipeline(deals: DealRow[]): Pipeline {
  const columns: Pipeline["columns"] = { new: [], qualified: [], proposal: [], negotiation: [], won: [], lost: [] };
  for (const deal of deals) columns[deal.stage].push({ ...deal, position: columns[deal.stage].length });
  return { columns };
}

export function makeEntry(extra: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: "activity",
    id: 7,
    at: "2026-12-20T14:05:00Z",
    type: "call",
    description: "Called about the renewal",
    follow_up_date: null,
    follow_up_done: false,
    editable: true,
    deal: null,
    contact: null,
    ...extra,
  };
}
