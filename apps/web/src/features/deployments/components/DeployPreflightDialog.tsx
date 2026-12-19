import { useEffect, useState } from "react";
import { IntegrationSetupDialog, useIntegrationCatalog, useRunPreflight } from "@/features/environment";
import { IntegrationLogo } from "@/shared/components/integration-logo";
import { Button } from "@/shared/components/ui/Button";
import { useDeploy } from "../hooks/useDeployment";
import { failedProviders } from "../lib";
import { usePreflightDialogStore } from "../store";

interface DeployPreflightDialogProps {
  readonly projectId: string;
  readonly onClose: () => void;
  readonly onRetryDeploy: () => void;
}

function DeployPreflightDialog({ projectId, onClose, onRetryDeploy }: DeployPreflightDialogProps) {
  const preflight = useRunPreflight(projectId);
  const { data: catalog } = useIntegrationCatalog(projectId);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const { mutate: runPreflight } = preflight;

  useEffect(() => {
    runPreflight("production");
  }, [runPreflight]);

  const failures = failedProviders(preflight.data?.checks ?? [], catalog?.catalog ?? []);
  const selectedEntry = catalog?.catalog.find((entry) => entry.provider === selectedProvider);
  const selectedConfiguration = catalog?.configurations.find(
    (item) => item.provider === selectedProvider && item.environment === "production",
  );
  const isReady = preflight.data?.ok === true;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="deploy-preflight-title"
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="deploy-preflight-title" className="text-lg font-bold text-foreground">
          {isReady ? "Ready to deploy" : "Production keys needed before deploying"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {isReady
            ? "Everything is configured for production."
            : "Test keys only work in development. Add your own production keys for these services."}
        </p>
        {preflight.isPending && <p className="mt-4 text-sm text-muted">Checking…</p>}
        {preflight.isError && <p className="mt-4 text-sm text-danger">{preflight.error.message}</p>}
        <ul className="mt-4 space-y-2">
          {failures.map((failure) => (
            <li key={failure.entry.provider} className="flex items-center gap-3 rounded-xl border border-border p-3">
              <IntegrationLogo provider={failure.entry.provider} className="size-6 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">{failure.entry.name}</p>
                <p className="text-xs text-muted">{failure.message}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setSelectedProvider(failure.entry.provider)}>
                Set production keys
              </Button>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          <Button variant="secondary" size="sm" disabled={preflight.isPending} onClick={() => runPreflight("production")}>
            Check again
          </Button>
          {isReady && <Button variant="premium" size="sm" onClick={onRetryDeploy}>Deploy</Button>}
        </div>
      </section>
      {selectedEntry && (
        <IntegrationSetupDialog
          key={selectedEntry.provider}
          projectId={projectId}
          entry={selectedEntry}
          environment="production"
          configuration={selectedConfiguration}
          onClose={() => {
            setSelectedProvider(null);
            runPreflight("production");
          }}
        />
      )}
    </div>
  );
}

export function DeployPreflightHost() {
  const projectId = usePreflightDialogStore((state) => state.projectId);
  if (!projectId) return null;
  return <DeployPreflightSession projectId={projectId} />;
}

function DeployPreflightSession({ projectId }: { readonly projectId: string }) {
  const deploy = useDeploy(projectId);
  const close = usePreflightDialogStore((state) => state.close);
  return (
    <DeployPreflightDialog
      projectId={projectId}
      onClose={close}
      onRetryDeploy={() => {
        close();
        deploy.mutate({});
      }}
    />
  );
}
