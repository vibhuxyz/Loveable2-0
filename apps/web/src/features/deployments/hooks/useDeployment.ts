import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deploymentApi } from "../api/deploymentApi";
import { apiErrorCode } from "@/shared/lib/api-error";
import { DEPLOY_PREFLIGHT_FAILED, TERMINAL_DEPLOYMENT_STATES, type DeployRequest } from "../schemas/deploymentSchemas";
import { hostingKeys } from "../api/keys";
import { usePreflightDialogStore } from "../store";

export function useVercelStatus(options: { isEnabled: boolean } = { isEnabled: true }) {
  return useQuery({
    queryKey: ["vercel-status"],
    queryFn: deploymentApi.getVercelStatus,
    enabled: options.isEnabled,
    // The OAuth flow finishes in the tab it opened in, not this one —
    // recheck when the user tabs back so "Connect" flips to "Deploy"
    // without a manual refresh.
    refetchOnWindowFocus: true,
  });
}

export function useConnectVercel() {
  return useMutation({
    mutationFn: (projectId: string) =>
      deploymentApi.startVercelConnect(projectId),
    onSuccess: ({ url }) => {
      window.open(url, "_blank", "noopener,noreferrer");
    },
  });
}

export function useDeploy(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: DeployRequest = {}) => deploymentApi.deploy(projectId, request),
    onSuccess: (deployment) => {
      queryClient.setQueryData(["deployment", projectId, deployment.id], deployment);
      void queryClient.invalidateQueries({ queryKey: hostingKeys.project(projectId), exact: true });
    },
    onError: (error) => {
      if (apiErrorCode(error) === DEPLOY_PREFLIGHT_FAILED) usePreflightDialogStore.getState().open(projectId);
    },
  });
}

export function useDeploymentStatus(
  projectId: string,
  deploymentId: string | undefined,
) {
  return useQuery({
    queryKey: ["deployment", projectId, deploymentId],
    queryFn: () => deploymentApi.getDeployment(projectId, deploymentId!),
    enabled: !!deploymentId,
    refetchInterval: (query) => {
      const state = query.state.data?.readyState;
      return state && TERMINAL_DEPLOYMENT_STATES.has(state) ? false : 3000;
    },
  });
}

export function useSetGallery(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: { isPublic: boolean; publicUrl: string | null }) =>
      deploymentApi.setGallery(projectId, request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["gallery"] }),
  });
}
