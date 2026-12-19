import { DevLogsResponse } from "@repo/contracts";
import { httpClient } from "@/shared/lib/httpClient";

export const logsApi = {
  getDevLogs: (sessionId: string, after: number, signal?: AbortSignal) =>
    httpClient
      .get(`/v1/sessions/${encodeURIComponent(sessionId)}/dev-logs?after=${after}`, signal)
      .then((body) => DevLogsResponse.parse(body)),
};
