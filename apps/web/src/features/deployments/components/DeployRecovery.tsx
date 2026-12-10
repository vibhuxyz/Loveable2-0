import { Button } from "@/shared/components/ui/Button";
import { DEPLOY_NEEDS_ACKNOWLEDGEMENT, DEPLOY_NOT_VERIFIED, type DeployRequest } from "../schemas/deploymentSchemas";

interface DeployRecoveryProps {
  readonly code: string | undefined;
  readonly isPending: boolean;
  readonly onDeploy: (request: DeployRequest) => void;
}

export function DeployRecovery({ code, isPending, onDeploy }: DeployRecoveryProps) {
  if (code !== DEPLOY_NEEDS_ACKNOWLEDGEMENT && code !== DEPLOY_NOT_VERIFIED) return null;
  return (
    <div className="flex items-center gap-2">
      <Button variant="secondary" size="sm" disabled={isPending} onClick={() => onDeploy({ target: "last-verified" })}>
        Deploy last verified version
      </Button>
      {code === DEPLOY_NEEDS_ACKNOWLEDGEMENT && (
        <Button variant="ghost" size="sm" disabled={isPending} onClick={() => onDeploy({ target: "head", acknowledgeUnchecked: true })}>
          Deploy unchecked version anyway
        </Button>
      )}
    </div>
  );
}
