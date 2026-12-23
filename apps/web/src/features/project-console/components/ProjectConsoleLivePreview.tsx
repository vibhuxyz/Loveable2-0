import { useState } from "react";
import { ExternalLink, Monitor, Pencil, Upload } from "lucide-react";
import { useProjectThumbnail } from "@/features/projects/hooks/useProjectThumbnail";
import type { Project } from "@/features/projects/schemas/projectSchemas";
import { useProjectConsoleOverview } from "../hooks/useProjectConsoleOverview";

interface Props {
  project: Project;
  onEdit: () => void;
  onPublish: () => void;
  publishLabel: string;
  isPending: boolean;
  notice?: string;
}

const PREVIEW_MESSAGES = {
  PROVISIONING: "We’re getting your app ready.",
  BUILDING: "Your preview will appear here when your app is ready.",
  ERROR: "Your app couldn’t be built. Open the editor to review it.",
  READY: "Open the editor to start a preview of your app.",
} satisfies Record<Project["status"], string>;

function AppPreview({ project }: Pick<Props, "project">) {
  const { data, error, isLoading } = useProjectConsoleOverview(project.id);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = data?.previewUrl ?? project.previewUrl;
  const preview = url && /^https?:\/\//i.test(url) ? url : null;
  const hasFailed = preview ? failedUrl === preview : Boolean(error);
  const isLive = preview !== null && !hasFailed;
  const shotUrl = useProjectThumbnail(project.id, !isLoading && !isLive);
  const status = data?.status ?? project.status;
  const message = isLoading ? "Loading preview…" : PREVIEW_MESSAGES[status];

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-5 py-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Monitor size={17} /> App preview</h2>
        {preview && <a href={preview} target="_blank" rel="noreferrer"
          className="flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline">
          Open preview <ExternalLink size={14} />
        </a>}
      </div>
      {isLive ? (
        <iframe src={preview} title={`Preview of ${project.name}`} onError={() => setFailedUrl(preview)}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          className="block h-[60dvh] min-h-72 w-full border-0" />
      ) : shotUrl ? (
        <img src={shotUrl} alt={`Home page of ${project.name} from its last build`} width={1280} height={800}
          className="block h-[60dvh] min-h-72 w-full object-cover object-top" />
      ) : (
        <div role="status" className="grid min-h-72 place-items-center bg-sky-50/50 p-8 text-center text-sm text-muted">
          <p className="max-w-xs">{hasFailed ? "Preview unavailable. Open the editor to try again." : message}</p>
        </div>
      )}
    </section>
  );
}

export function ProjectConsoleLivePreview({ project, onEdit, onPublish, publishLabel, isPending, notice }: Props) {
  const isPublished = project.hasProductionDeployment;
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-10">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">{project.name}</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            <span className={`size-2 rounded-full ${isPublished ? "bg-emerald-600" : "bg-zinc-400"}`} />
            {isPublished ? "Published" : "Not published"}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 text-sm font-semibold">
          <button type="button" onClick={onEdit}
            className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 shadow-xs hover:bg-zinc-100">
            <Pencil size={16} /> Resume Building
          </button>
          <button type="button" onClick={onPublish} disabled={isPending}
            className="flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-white hover:bg-zinc-700 disabled:opacity-60">
            <Upload size={16} /> {publishLabel}
          </button>
        </div>
      </div>
      {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
      <AppPreview project={project} />
    </main>
  );
}
