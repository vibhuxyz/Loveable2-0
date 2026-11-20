import { useState } from "react";
import { useOpsOverview } from "../hooks";
import { HealthPills } from "./HealthPills";
import { LatencyChart } from "./LatencyChart";
import { MetricGrid } from "./MetricGrid";
import { OpsToolbar } from "./OpsToolbar";
import { SideCards } from "./SideCards";
import { EventsTable, SessionsTable, TurnsTable } from "./tables";

export function OpsView() {
  const [isAutoRefresh, setIsAutoRefresh] = useState(true);
  const query = useOpsOverview(isAutoRefresh);
  const data = query.data;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl px-6 py-8">
        <OpsToolbar
          generatedAt={data?.generatedAt}
          isAutoRefresh={isAutoRefresh}
          isFetching={query.isFetching}
          onRefresh={() => void query.refetch()}
          onToggleAutoRefresh={() => setIsAutoRefresh((value) => !value)}
        />
        {query.error instanceof Error ? (
          <p className="mt-4 text-sm text-danger">{query.error.message}</p>
        ) : null}
        {data ? (
          <>
            <HealthPills probes={data.health} />
            <MetricGrid metrics={data.metrics} />
            <LatencyChart bars={data.bars} />
            <SideCards totalErrors={data.errors.total} groups={data.errors.groups} cost={data.cost} spendByPurpose={data.spendByPurpose} />
            <SessionsTable rows={data.sessions} />
            <TurnsTable rows={data.turns} />
            <EventsTable rows={data.events} />
          </>
        ) : (
          <p className="mt-8 text-sm text-muted">Loading ops…</p>
        )}
      </div>
    </div>
  );
}
