import { useState, type ReactNode } from "react";
import {
  useConnectVercel,
  useDeploy,
  useDeploymentStatus,
} from "../hooks/useDeployment";
import { useDeployAccess } from "../hooks/useHosting";
import { Button } from "@/shared/components/ui/Button";
import { apiErrorCode } from "@/shared/lib/api-error";
import { DEPLOY_PREFLIGHT_FAILED, type DeployRequest } from "../schemas/deploymentSchemas";
import { DeploymentStatus } from "./DeploymentStatus";
import { DeployRecovery } from "./DeployRecovery";
import { GalleryToggle } from "./GalleryToggle";

// Shipping to production is the "premium" moment in the product — it is the
// one place outside billing where pink is the right color.
export function DeployButton({ projectId, icon }: { projectId: string; icon?: ReactNode }) {
  const access = useDeployAccess(projectId);
  const connectVercel = useConnectVercel();
  const deploy = useDeploy(projectId);
  const [deploymentId, setDeploymentId] = useState<string>();
  const { data: deployment } = useDeploymentStatus(projectId, deploymentId);

  const runDeploy = (request: DeployRequest) =>
    deploy.mutate(request, { onSuccess: (d) => setDeploymentId(d.id) });

  const isPreflightFailure = deploy.isError && apiErrorCode(deploy.error) === DEPLOY_PREFLIGHT_FAILED;

  if (access === "loading") return null;

  if (access === "needs-connect") {
    return (
      <div className="flex items-center gap-2">
        <Button
          variant="premium"
          size="md"
          className="gap-2 px-5 py-2 text-[13px]"
          onClick={() => connectVercel.mutate(projectId)}
          disabled={connectVercel.isPending}
        >
          {icon}
          {connectVercel.isPending ? "Opening…" : "Connect Vercel"}
        </Button>
        {connectVercel.isError && (
          <span className="text-xs text-danger">{connectVercel.error.message}</span>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="premium"
        size="md"
        className="gap-2 px-5 py-2 text-[13px]"
        onClick={() => runDeploy({})}
        disabled={deploy.isPending}
      >
        {icon}
        {deploy.isPending ? "Deploying…" : "Deploy"}
      </Button>
      {deployment && <DeploymentStatus deployment={deployment} />}
      {deployment?.readyState === "READY" && deployment.aliasUrl && <GalleryToggle projectId={projectId} aliasUrl={deployment.aliasUrl} />}
      {deploy.isError && !isPreflightFailure && <span className="text-xs text-danger">{deploy.error.message}</span>}
      {deploy.isError && <DeployRecovery code={apiErrorCode(deploy.error)} isPending={deploy.isPending} onDeploy={runDeploy} />}
    </div>
  );
}
