import { useState } from "react";
import { INTEGRATION_ENVIRONMENTS, type IntegrationEnvironment } from "@repo/contracts";
import { ArrowLeft, Plus, Triangle } from "lucide-react";
import { ConnectorCatalog, useEnvironmentOverview, useIntegrationCatalog } from "@/features/environment";
import { IntegrationLogo } from "@/shared/components/integration-logo";
import { appConnections, ENVIRONMENT_LABELS } from "./connections";

interface Props {
  projectId: string;
  projectName: string;
  onIntegrate: () => void;
}

function ConnectionList({ projectId }: Pick<Props, "projectId">) {
  const development = useEnvironmentOverview(projectId, "development");
  const preview = useEnvironmentOverview(projectId, "preview");
  const production = useEnvironmentOverview(projectId, "production");
  const catalog = useIntegrationCatalog(projectId);
  const queries = [development, preview, production];
  const overviews = queries.flatMap(({ data }) => data ? [data] : []);
  const connections = appConnections(overviews, catalog.data);
  const hasHosting = overviews.some(({ vercel }) => vercel.connected && vercel.vercelProjectId);
  const error = catalog.error ?? queries.find((query) => query.error)?.error;
  const isLoading = catalog.isLoading || queries.some((query) => query.isLoading);
  return (
    <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white shadow-sm">
      {error && <p className="p-5 text-sm text-danger" role="alert">Some connections couldn’t load. {error.message}</p>}
      {isLoading && <p role="status" className="p-5 text-sm text-muted">Checking connections…</p>}
      {!isLoading && !error && !connections.length && !hasHosting && (
        <div className="px-5 py-14 text-center">
          <h2 className="font-semibold">No connections yet</h2>
          <p className="mt-2 text-sm text-muted">Add a connection to accept payments, send emails, or let people sign in.</p>
        </div>
      )}
      {connections.map((connection) => <ConnectionRow key={connection.provider} {...connection} />)}
      {hasHosting && (
        <div className="flex items-center gap-4 p-5 text-sm font-semibold">
          <Triangle aria-hidden className="mx-2 size-6 fill-current" /> Vercel hosting
          <span className="ml-auto text-xs text-emerald-700">Connected</span>
        </div>
      )}
    </div>
  );
}

function ConnectionRow({ name, provider, locations }: ReturnType<typeof appConnections>[number]) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="flex items-center gap-4">
        <span className="grid size-10 place-items-center rounded-xl bg-slate-50">
          <IntegrationLogo provider={provider} className="size-6" />
        </span>
        <h2 className="text-sm font-semibold">{name}</h2>
      </div>
      <ul className="flex flex-wrap gap-2">
        {locations.map(({ environment, label }) => (
          <li key={environment} className={`rounded-full px-3 py-1 text-xs font-medium ${
            label === "Connected" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"
          }`}>
            {ENVIRONMENT_LABELS[environment]} · {label}
          </li>
        ))}
      </ul>
    </article>
  );
}

export function AppConnections({ projectId, projectName, onIntegrate }: Props) {
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [environment, setEnvironment] = useState<IntegrationEnvironment>("development");
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-8 sm:py-10">
      {isBrowsing ? (
        <>
          <button type="button" className="flex items-center gap-2 text-sm font-medium" onClick={() => setIsBrowsing(false)}>
            <ArrowLeft size={16} /> Back to connections
          </button>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose where to connect">
            {INTEGRATION_ENVIRONMENTS.map((item) => (
              <button key={item} type="button" aria-pressed={item === environment} onClick={() => setEnvironment(item)}
                className="rounded-full border border-border bg-white px-3 py-2 text-xs aria-pressed:border-blue-600 aria-pressed:text-blue-700">
                {ENVIRONMENT_LABELS[item]}
              </button>
            ))}
          </div>
          <div data-console-tools>
            <ConnectorCatalog projectId={projectId} environment={environment} onIntegrate={onIntegrate} />
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">App connections</h1>
              <p className="mt-2 text-sm wrap-anywhere text-muted">{projectName}</p>
            </div>
            <button type="button" onClick={() => setIsBrowsing(true)}
              className="flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700">
              <Plus size={16} /> Add a connection
            </button>
          </div>
          <ConnectionList projectId={projectId} />
        </>
      )}
    </main>
  );
}
