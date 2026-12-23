import { useState } from "react";
import type {
  DatabaseSource,
  EnvironmentOverviewResponse,
  IntegrationEnvironment,
} from "@repo/contracts";
import {
  useDeleteEnvironmentVariable,
  useEnvironmentOverview,
  useRunPreflight,
  useSetEnvironmentVariable,
  useSyncVercelEnv,
  useTestIntegration,
} from "../hooks/useEnvironment";
import { EnvironmentHeader } from "./EnvironmentHeader";
import { IntegrationsList } from "./IntegrationsList";
import { PreflightCheckCard } from "./PreflightCheckCard";
import { VariablesTable } from "./VariablesTable";
import { ConnectorCatalog } from "../catalog";

const NO_DATABASE: DatabaseSource = { source: "NOT_REQUIRED", databaseName: null };

const SESSION_KEY = "AUTH_SECRET";

function usesSessionKey(overview: EnvironmentOverviewResponse | undefined) {
  if (!overview) return false;
  const { manifest, integrations, environment } = overview;
  return Boolean(
    manifest?.auth.required ||
    manifest?.environments[environment].requiredVars.includes(SESSION_KEY) ||
    manifest?.envVars.some((item) => item.key === SESSION_KEY && item.required && item.scopes.includes(environment)) ||
    integrations.some((item) => (item.provider === "auth" || item.provider === "google-oauth") &&
      (item.required || ["configured", "verified", "connected"].includes(item.status))),
  );
}

interface ProjectEnvironmentViewProps {
  projectId?: string;
  projectName: string;
  onIntegrate?: () => void;
  section?: "environment" | "connectors" | "payments" | "secrets";
}

export function ProjectEnvironmentView({
  projectId,
  onIntegrate,
  section = "environment",
}: ProjectEnvironmentViewProps) {
  const [selectedEnv, setSelectedEnv] = useState<IntegrationEnvironment>("development");
  const { data: overview, isLoading, isPlaceholderData, error } = useEnvironmentOverview(projectId, selectedEnv);
  const database = overview?.database ?? NO_DATABASE;
  const setVarMutation = useSetEnvironmentVariable(projectId ?? "");
  const deleteVarMutation = useDeleteEnvironmentVariable(projectId ?? "");
  const testIntegrationMutation = useTestIntegration(projectId ?? "");
  const runPreflightMutation = useRunPreflight(projectId ?? "");
  const syncVercelMutation = useSyncVercelEnv(projectId ?? "");

  const actionError = runPreflightMutation.error ?? syncVercelMutation.error ?? testIntegrationMutation.error
    ?? setVarMutation.error ?? deleteVarMutation.error;

  if (error) return <p role="alert" className="text-danger">{error.message}</p>;
  if (isLoading || isPlaceholderData) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-muted">
        Loading environment configuration…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <EnvironmentHeader
        selectedEnv={selectedEnv}
        onSelectEnv={(environment) => {
          if (environment === selectedEnv) return;
          setVarMutation.reset();
          deleteVarMutation.reset();
          runPreflightMutation.reset();
          syncVercelMutation.reset();
          testIntegrationMutation.reset();
          setSelectedEnv(environment);
        }}
        isPreflightPending={runPreflightMutation.isPending}
        isSyncPending={syncVercelMutation.isPending}
        onRunPreflight={() => runPreflightMutation.mutate(selectedEnv)}
        onSyncVercel={() => syncVercelMutation.mutate(selectedEnv)}
        vercelConnected={Boolean(overview?.vercel.connected)}
      />

      {actionError && <p role="alert" className="text-danger">{actionError.message}</p>}
      {syncVercelMutation.data && (
        <p role="status">Synced {syncVercelMutation.data.syncedCount} variables to Vercel ({selectedEnv}).</p>
      )}
      {runPreflightMutation.data && (
        <PreflightCheckCard result={runPreflightMutation.data} onClose={runPreflightMutation.reset} />
      )}

      {section === "connectors" && projectId && (
        <ConnectorCatalog projectId={projectId} environment={selectedEnv} onIntegrate={onIntegrate} />
      )}

      {section === "payments" && projectId && (
        <ConnectorCatalog projectId={projectId} environment={selectedEnv} initialCategory="payments" />
      )}

      {section === "secrets" && (
        <VariablesTable key={selectedEnv}
          usesSessionKey={usesSessionKey(overview)}
          variables={overview?.variables ?? []}
          database={database}
          selectedEnv={selectedEnv}
          onSetVariable={(input) => setVarMutation.mutate(input)}
          onDeleteVariable={(input) => deleteVarMutation.mutate(input)}
        />
      )}

      {section === "environment" && (
        <IntegrationsList
          integrations={overview?.integrations ?? []}
          database={database}
          environment={selectedEnv}
          testingProvider={testIntegrationMutation.isPending ? testIntegrationMutation.variables.provider : null}
          onTestIntegration={(provider) => testIntegrationMutation.mutate({ provider, environment: selectedEnv })}
        />
      )}
    </div>
  );
}
