import { workspaceRoot } from "@repo/contracts/files";
import { resolveProjectRuntimeEnvVars } from "@repo/db";
import type { ApiClient } from "./api";
import { failed, restartBuiltApp, runFeatureChecks, startApp, type CheckResult } from "./checks";
import type { CheckSuite } from "./specs";

const WORKTREE_SESSION_PREFIX = "session-";
const DEVELOPMENT_ENVIRONMENT = "development";

export interface CheckBuiltAppInput {
  readonly client: ApiClient;
  readonly projectId: string;
  readonly sessionId: string;
  readonly runLabel: string;
  readonly isImageUploadExpected: boolean;
  readonly suite: CheckSuite;
  readonly onProgress: (line: string) => void;
}

export interface CheckedApp {
  readonly appUrl: string;
  readonly checks: readonly CheckResult[];
}

export async function checkBuiltApp(input: CheckBuiltAppInput): Promise<CheckedApp> {
  const app = await startApp(input.client, input.sessionId);
  if (app.kind === "not-ready") {
    return { appUrl: app.baseUrl, checks: [failed("the built app starts and serves its home page", `${app.baseUrl} did not return a clean 200 in time`)] };
  }
  input.onProgress(`app is serving at ${app.baseUrl}`);
  const projectEnv = await resolveProjectRuntimeEnvVars({ projectId: input.projectId, environment: DEVELOPMENT_ENVIRONMENT });
  const workspaceDir = workspaceRoot(input.projectId, `${WORKTREE_SESSION_PREFIX}${input.sessionId}`);
  const checks = await runFeatureChecks({
    baseUrl: app.baseUrl,
    workspaceDir,
    projectEnv,
    runLabel: input.runLabel,
    isImageUploadExpected: input.isImageUploadExpected,
    suite: input.suite,
    restartApp: () => restartBuiltApp({ client: input.client, sessionId: input.sessionId, workspaceDir, baseUrl: app.baseUrl }),
  });
  return { appUrl: app.baseUrl, checks };
}
