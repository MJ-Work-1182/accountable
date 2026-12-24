// The shapes the backend sends. Money arrives as dollars (`value`); use `cents()` to work with it.

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";

export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const STATUSES: Status[] = ["lead", "qualified", "customer"];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};
export const STATUS_LABELS: Record<Status, string> = { lead: "Lead", qualified: "Qualified", customer: "Customer" };
export const TYPE_LABELS: Record<ActivityType, string> = { note: "Note", call: "Call", email: "Email" };

export function isOpen(stage: Stage): boolean {
  return stage !== "won" && stage !== "lost";
}

export type Meta = {
  stages: { key: Stage; label: string; probability: number }[];
  statuses: Status[];
  activity_types: ActivityType[];
  today: string;
};

export type OrganizationRow = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
};

export type LinkedDeal = { id: number; name: string; stage: Stage; value: number; close_date: string; late: boolean };

export type Organization = OrganizationRow & {
  contacts: { id: number; name: string; job_title: string | null; status: Status; email: string | null }[];
  deals: LinkedDeal[];
};

export type ContactRow = {
  id: number;
  name: string;
  status: Status;
  organization_id: number | null;
  organization_name: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  last_activity: string | null;
};

export type Contact = ContactRow & { deals: (LinkedDeal & { organization_name: string })[] };

export type DealRow = {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  expected: number | null;
  close_date: string;
  late: boolean;
  position: number;
  created_at: string;
};

export type Linked = { id: number; name: string };

export type TimelineEntry = {
  kind: "activity" | "stage_change";
  id: number;
  at: string;
  type: ActivityType | null;
  description: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  editable: boolean;
  deal: Linked | null;
  contact: Linked | null;
};

export type Timeline = { entries: TimelineEntry[]; total: number; has_more: boolean };

export type Activity = {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  contact_id: number | null;
  deal_id: number | null;
};

export type Pipeline = { columns: Record<Stage, DealRow[]> };

export type MoveResult = {
  deal: DealRow;
  changed: Partial<{ stage: Stage; probability: number; close_date: string }>;
  columns: Partial<Record<Stage, number[]>>;
};

export type DeletePreview = {
  name: string;
  message: string;
  can_delete?: boolean;
  contact_count?: number;
  deal_count?: number;
  activity_count?: number;
};

export type FollowUp = {
  id: number;
  type: ActivityType;
  description: string;
  follow_up_date: string;
  deal: Linked | null;
  contact: Linked | null;
};

export type Month = {
  month: string;
  label: string;
  year: number;
  current: boolean;
  revenue: number;
  won: number;
  lost: number;
};

export type FunnelData = {
  stages: { stage: Stage; value: number; count: number }[];
  steps: { from_stage: Stage; to_stage: Stage; share: number | null; dropped: number }[];
  weakest: number | null;
  win_rate: number | null;
};

export type Dashboard = {
  today: string;
  summary: { overdue_follow_ups: number; late_deals: number };
  figures: {
    revenue_won: { value: number; this_month: number };
    deals_won: { count: number; this_month: number };
    open_pipeline: { value: number; count: number };
    expected: { value: number; share: number | null };
  };
  months: Month[];
  best_month: { month: string; label: string; revenue: number } | null;
  band: { stage: Stage; value: number; count: number; expected: number }[];
  funnel: FunnelData;
  follow_ups: { overdue: FollowUp[]; upcoming: FollowUp[]; later: FollowUp[] };
  recent: TimelineEntry[];
};

export type RecordKind = "organization" | "contact" | "deal";
export const RECORD_PATHS: Record<RecordKind, string> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
};
