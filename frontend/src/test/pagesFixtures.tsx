// Fixtures and a render helper for the page tests: a page mounted with the forms and delete
// providers the Shell gives it, a toaster, and a stand-in for wherever it navigates to.
import type { ReactElement } from "react";
import { Route, Routes, useLocation } from "react-router";
import { Toaster } from "sonner";
import type {
  Contact,
  ContactRow,
  Dashboard,
  DealRow,
  Meta,
  Organization,
  OrganizationRow,
  Pipeline,
  Timeline,
} from "../api/types";
import { DeleteProvider } from "../components/ConfirmDelete";
import { FormProvider } from "../components/Forms";
import { renderWithProviders } from "./render";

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

export function organizationRow(overrides: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id: 1,
    name: "Northwind Traders",
    website: "https://www.northwind.example/",
    industry: "Logistics",
    notes: "Prefers email.",
    contact_count: 1,
    open_deal_count: 1,
    open_value: 48000,
    ...overrides,
  };
}

export function contactRow(overrides: Partial<ContactRow> = {}): ContactRow {
  return {
    id: 10,
    name: "Maria Lopez",
    status: "qualified",
    organization_id: 1,
    organization_name: "Northwind Traders",
    job_title: "Head of Operations",
    email: "maria@northwind.example",
    phone: "555-0100",
    last_activity: "2026-12-20T15:00:00Z",
    ...overrides,
  };
}

export function dealRow(overrides: Partial<DealRow> = {}): DealRow {
  return {
    id: 100,
    name: "Fleet renewal",
    organization_id: 1,
    organization_name: "Northwind Traders",
    main_contact_id: 10,
    main_contact_name: "Maria Lopez",
    stage: "proposal",
    value: 48000,
    probability: 50,
    expected: 24000,
    close_date: "2027-01-15",
    late: false,
    position: 0,
    created_at: "2026-11-01T09:00:00Z",
    ...overrides,
  };
}

export function organization(overrides: Partial<Organization> = {}): Organization {
  return {
    ...organizationRow(),
    contacts: [
      {
        id: 10,
        name: "Maria Lopez",
        job_title: "Head of Operations",
        status: "qualified",
        email: "maria@northwind.example",
      },
    ],
    deals: [{ id: 100, name: "Fleet renewal", stage: "proposal", value: 48000, close_date: "2027-01-15", late: true }],
    ...overrides,
  };
}

export function contact(overrides: Partial<Contact> = {}): Contact {
  return {
    ...contactRow(),
    deals: [
      {
        id: 100,
        name: "Fleet renewal",
        stage: "proposal",
        value: 48000,
        close_date: "2027-01-15",
        late: true,
        organization_name: "Northwind Traders",
      },
    ],
    ...overrides,
  };
}

export const emptyTimeline: Timeline = { entries: [], total: 0, has_more: false };

export function pipeline(): Pipeline {
  return {
    columns: {
      new: [dealRow({ id: 101, name: "Warehouse sensors", stage: "new", value: 10000, probability: 10 })],
      qualified: [],
      proposal: [dealRow()],
      negotiation: [],
      won: [dealRow({ id: 102, name: "Old contract", stage: "won", value: 90000, probability: 100 })],
      lost: [],
    },
  };
}

export function dashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  return {
    today: TODAY,
    summary: { overdue_follow_ups: 1, late_deals: 2 },
    figures: {
      revenue_won: { value: 90000, this_month: 0 },
      deals_won: { count: 1, this_month: 0 },
      open_pipeline: { value: 58000, count: 2 },
      expected: { value: 25000, share: 43 },
    },
    months: [{ month: "2026-12", label: "Dec", year: 2026, current: true, revenue: 0, won: 0, lost: 0 }],
    best_month: null,
    band: [{ stage: "proposal", value: 48000, count: 1, expected: 24000 }],
    funnel: { stages: [], steps: [], weakest: null, win_rate: null },
    follow_ups: {
      overdue: [
        {
          id: 7,
          type: "call",
          description: "Call about the renewal",
          follow_up_date: "2026-12-20",
          deal: { id: 100, name: "Fleet renewal" },
          contact: null,
        },
      ],
      upcoming: [],
      later: [],
    },
    recent: [],
    ...overrides,
  };
}

/** Everything the add and edit forms read when they open, so opening one needs no more setup. */
export const formReplies = {
  "/api/meta": { body: meta },
  "/api/organizations": { body: [organizationRow()] },
  "/api/organizations/industries": { body: ["Logistics"] },
  "/api/contacts": { body: [contactRow()] },
  "/api/deals": { body: [dealRow()] },
};

export const notFound = { status: 404, body: { detail: "Not found." } };
export const serverError = { status: 500, body: { detail: "Something went wrong." } };

function Elsewhere() {
  const location = useLocation();
  return <p data-testid="elsewhere">{location.pathname + location.search}</p>;
}

/** Renders a page at `route`, mounted at `path` (such as "deals/:id"), as the Shell would hold it. */
export function renderPage(page: ReactElement, { route, path }: { route: string; path: string }) {
  return renderWithProviders(
    <FormProvider>
      <DeleteProvider>
        <Routes>
          <Route path={path} element={page} />
          <Route path="*" element={<Elsewhere />} />
        </Routes>
        <Toaster />
      </DeleteProvider>
    </FormProvider>,
    { route },
  );
}
