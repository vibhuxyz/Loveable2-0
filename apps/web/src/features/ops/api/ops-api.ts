import { OpsOverviewSchema, type OpsOverview } from "@repo/contracts";
import { httpClient } from "@/shared/lib/httpClient";

export const opsApi = {
  getOverview: (signal?: AbortSignal): Promise<OpsOverview> =>
    httpClient.get("/v1/ops", signal).then((res) => OpsOverviewSchema.parse(res)),
};
