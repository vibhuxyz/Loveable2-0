import { Eye, Upload } from "lucide-react";
import { useConnectVercel, useDeploy } from "@/features/deployments/hooks/useDeployment";
import { useDeployAccess } from "@/features/deployments/hooks/useHosting";
import { useWorkspaceStore } from "@/stores/workspaceStore";

export function ReleaseActions({ projectId }: { projectId?: string }) {
  const setActiveTab = useWorkspaceStore((state) => state.setActiveTab);
  return (
    <div className="flex gap-2">
      {projectId ? <PublishAction projectId={projectId} /> : null}
      <button
        type="button"
        onClick={() => setActiveTab("preview")}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-surface-3 px-3 py-1.5 text-[13px] font-medium text-foreground"
      >
        <Eye aria-hidden="true" className="size-3.5" /> Preview
      </button>
    </div>
  );
}

function PublishAction({ projectId }: { projectId: string }) {
  const access = useDeployAccess(projectId);
  const connect = useConnectVercel();
  const deploy = useDeploy(projectId);
  const isPending = connect.isPending || deploy.isPending;
  return (
    <button
      type="button"
      disabled={access === "loading" || isPending}
      onClick={() => {
        if (access === "needs-connect") {
          connect.mutate(projectId);
          return;
        }
        deploy.mutate({});
      }}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-info px-3 py-1.5 text-[13px] font-medium text-background disabled:opacity-60"
    >
      <Upload aria-hidden="true" className="size-3.5" /> {isPending ? "Publishing…" : "Publish"}
    </button>
  );
}
