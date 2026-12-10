import { createApiClient, provisionProject, startBuild, type ApiClient } from "./api";
import { checkBuiltApp } from "./check-built-app";
import { evaluationOutcome } from "./checks";
import { collectRunMetrics } from "./metrics";
import { waitForBuild } from "./progress";
import type { AppSpec } from "./specs";
import type { AppRunResult } from "./types";

export interface RunAppInput {
  readonly spec: AppSpec;
  readonly apiUrl: string;
  readonly runId: string;
  readonly onProgress: (line: string) => void;
}

function isCompleted(outcome: Awaited<ReturnType<typeof waitForBuild>>): boolean {
  return outcome.kind === "finished" && outcome.snapshot.jobStatus === "SUCCEEDED" && outcome.snapshot.runStatus === "COMPLETED";
}

export async function runApp(input: RunAppInput): Promise<AppRunResult> {
  const { spec, apiUrl, runId, onProgress } = input;
  const startedAt = new Date();
  const anonymous: ApiClient = createApiClient(apiUrl);
  const project = await provisionProject(anonymous, `${runId}-${spec.id}`);
  onProgress(`${spec.id}: project ${project.projectId}, session ${project.sessionId}`);
  const started = await startBuild(project, spec.prompt);
  onProgress(`${spec.id}: plan ${started.blueprintId}, job ${started.jobId}`);
  const build = await waitForBuild({
    client: project.client,
    jobId: started.jobId,
    sessionId: project.sessionId,
    blueprintId: started.blueprintId,
    onProgress: (line) => onProgress(`${spec.id}: ${line}`),
  });
  const isBuilt = isCompleted(build);
  const checked = isBuilt
    ? await checkBuiltApp({
        client: project.client,
        projectId: project.projectId,
        sessionId: project.sessionId,
        runLabel: runId,
        isImageUploadExpected: spec.isImageUploadExpected,
        suite: spec.checks,
        onProgress: (line) => onProgress(`${spec.id}: ${line}`),
      })
    : { appUrl: undefined, checks: [] };
  const durationMs = Date.now() - startedAt.getTime();
  return {
    appId: spec.id,
    startedAt: startedAt.toISOString(),
    durationMs,
    projectId: project.projectId,
    sessionId: project.sessionId,
    build,
    isBuilt,
    appUrl: checked.appUrl,
    checks: checked.checks,
    outcome: isBuilt ? evaluationOutcome(checked.checks) : "failed",
    metrics: await collectRunMetrics(project.sessionId, durationMs),
  };
}
