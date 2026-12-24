import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useTimeline } from "../api/queries";
import type { TimelineEntry as Entry, Timeline as TimelineData } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import { LoadFailed, Loading } from "../components/LoadFailed";
import ui from "../components/ui.module.css";
import { api } from "../lib/api";
import { useToday } from "../lib/useToday";
import { LogActivity } from "./LogActivity";
import styles from "./Timeline.module.css";
import { TimelineEntry } from "./TimelineEntry";

const PAGE = 50;

/** A contact's or deal's timeline, newest first, 50 at a time (A4, A5). */
export function Timeline({ kind, id }: { kind: "contact" | "deal"; id: number }) {
  const [limit, setLimit] = useState(PAGE);
  const timeline = useTimeline(kind, id, limit);
  const today = useToday();
  const queryClient = useQueryClient();

  // A3: tick or untick a follow-up from the timeline. It changes at once, and goes back if the save fails.
  const onTick = useCallback(
    async (entry: Entry, done: boolean) => {
      const mark = (value: boolean) =>
        queryClient.setQueriesData<TimelineData>({ queryKey: ["timeline"] }, (old) =>
          old
            ? {
                ...old,
                entries: old.entries.map((e) =>
                  e.kind === "activity" && e.id === entry.id ? { ...e, follow_up_done: value } : e,
                ),
              }
            : old,
        );
      await queryClient.cancelQueries({ queryKey: ["timeline"] });
      mark(done);
      try {
        await api(`/activities/${entry.id}`, { method: "PATCH", body: { follow_up_done: done } });
      } catch {
        mark(!done);
        toast.error("Couldn't update the follow-up. Try again.");
      }
      await queryClient.invalidateQueries();
    },
    [queryClient],
  );

  return (
    <section className={styles.timeline} aria-label="Timeline">
      <h2 className={ui.panelHeading}>Timeline</h2>
      <LogActivity kind={kind} id={id} />
      {timeline.isError && <LoadFailed what="the timeline" onRetry={() => timeline.refetch()} />}
      {timeline.data ? (
        timeline.data.entries.length === 0 ? (
          <EmptyState text="Nothing logged yet." compact />
        ) : (
          <>
            <ol className={styles.entries}>
              {timeline.data.entries.map((entry) => (
                <TimelineEntry
                  key={`${entry.kind}-${entry.id}`}
                  entry={entry}
                  today={today}
                  showDeal={kind === "contact"}
                  onTick={onTick}
                />
              ))}
            </ol>
            {timeline.data.has_more && (
              <button type="button" className={`${ui.button} ${styles.more}`} onClick={() => setLimit((n) => n + PAGE)}>
                Show more
              </button>
            )}
          </>
        )
      ) : (
        !timeline.isError && <Loading />
      )}
    </section>
  );
}
