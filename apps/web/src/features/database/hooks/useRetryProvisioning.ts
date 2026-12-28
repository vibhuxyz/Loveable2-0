import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ProjectDatabaseEnvironment } from "@repo/contracts";
import { databaseApi } from "../api/databaseApi";
import { databaseOverviewQueryKey } from "./useDatabaseOverview";

export function useRetryProvisioning(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (environment: ProjectDatabaseEnvironment) =>
      databaseApi.retryProvisioning(projectId, environment),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: databaseOverviewQueryKey(projectId) }),
  });
}
