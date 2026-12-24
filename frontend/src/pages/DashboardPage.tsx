import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { useDashboard } from "../api/queries";
import type { FollowUp } from "../api/types";
import { LoadFailed, Loading } from "../components/LoadFailed";
import ui from "../components/ui.module.css";
import styles from "../dashboard/Dashboard.module.css";
import { Figures } from "../dashboard/Figures";
import { FollowUps } from "../dashboard/FollowUps";
import { PipelineBand } from "../dashboard/PipelineBand";
import { RecentActivity } from "../dashboard/RecentActivity";
import { RevenueChart } from "../dashboard/RevenueChart";
import { SalesFunnel } from "../dashboard/SalesFunnel";
import { SidePane } from "../dashboard/SidePane";
import { Summary } from "../dashboard/Summary";
import { useSidePane } from "../dashboard/useSidePane";
import { api } from "../lib/api";
import { useToday } from "../lib/useToday";
import { WonLostChart } from "../dashboard/WonLostChart";

export function DashboardPage() {
  const today = useToday();
  const dashboard = useDashboard(today);
  const queryClient = useQueryClient();
  const [paneOpen, setPaneOpen] = useSidePane();
  // Follow-ups ticked here leave the list at once, and come back if the save fails.
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());

  async function tick(item: FollowUp) {
    setTicked((set) => new Set(set).add(item.id));
    try {
      await api(`/activities/${item.id}`, { method: "PATCH", body: { follow_up_done: true } });
      toast.success("Follow-up done.");
    } catch {
      setTicked((set) => {
        const next = new Set(set);
        next.delete(item.id);
        return next;
      });
      toast.error(`Couldn't mark "${item.description}" done. Try again.`);
    }
    await queryClient.invalidateQueries();
  }

  const data = dashboard.data;
  const open = (items: FollowUp[]) => items.filter((f) => !ticked.has(f.id));
  const groups = data
    ? {
        overdue: open(data.follow_ups.overdue),
        upcoming: open(data.follow_ups.upcoming),
        later: open(data.follow_ups.later),
      }
    : null;

  return (
    <div className={styles.layout}>
      <main className={styles.main}>
        <h1 className={ui.pageTitle}>Dashboard</h1>
        {dashboard.isError && !data && <LoadFailed what="the dashboard" onRetry={() => dashboard.refetch()} />}
        {!data && !dashboard.isError && <Loading />}
        {data && groups && (
          <>
            <Summary overdue={groups.overdue.length} late={data.summary.late_deals} />
            <Figures figures={data.figures} />
            <RevenueChart months={data.months} best={data.best_month} />
            <div className={styles.two}>
              <SalesFunnel funnel={data.funnel} />
              <WonLostChart months={data.months} />
            </div>
            <PipelineBand band={data.band} />
          </>
        )}
      </main>
      {data && groups && (
        <SidePane
          open={paneOpen}
          onOpenChange={setPaneOpen}
          overdue={groups.overdue.length}
          upcoming={groups.upcoming.length}
        >
          <FollowUps groups={groups} today={today} onTick={tick} />
          <RecentActivity entries={data.recent} today={today} />
        </SidePane>
      )}
    </div>
  );
}
