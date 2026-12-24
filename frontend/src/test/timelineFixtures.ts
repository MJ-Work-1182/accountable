// Timeline entries shaped like the backend's /timeline replies, for component tests.
import type { Timeline, TimelineEntry } from "../api/types";

/** A moment in local time, as the backend's UTC ISO string. */
export function moment(year: number, month: number, day: number, hour: number, minute: number): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

export function activity(id: number, description: string, more: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: "activity",
    id,
    at: moment(2026, 12, 22, 14, 5),
    type: "call",
    description,
    follow_up_date: null,
    follow_up_done: false,
    editable: true,
    deal: null,
    contact: null,
    ...more,
  };
}

export function stageChange(id: number, description: string, more: Partial<TimelineEntry> = {}): TimelineEntry {
  return { ...activity(id, description, more), kind: "stage_change", type: null, editable: false, ...more };
}

export function timeline(entries: TimelineEntry[], hasMore = false): Timeline {
  return { entries, total: entries.length + (hasMore ? 50 : 0), has_more: hasMore };
}
