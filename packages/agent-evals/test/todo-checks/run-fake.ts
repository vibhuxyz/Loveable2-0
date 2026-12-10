import { runFeatureChecks, type CheckResult } from "../../src/app-build/checks";
import type { CheckSuite } from "../../src/app-build/specs";
import { newFakeState, startFakeTodoApp, type FakeFlaws } from "./fake-todo-app";

export async function checksAgainstFake(suite: CheckSuite, flaws: FakeFlaws): Promise<CheckResult[]> {
  const state = newFakeState();
  const running = { app: startFakeTodoApp(flaws, state) };
  try {
    return await runFeatureChecks({
      baseUrl: running.app.baseUrl,
      workspaceDir: "",
      projectEnv: {},
      runLabel: `fake-${suite}`,
      isImageUploadExpected: false,
      suite,
      restartApp: async () => {
        await running.app.stop();
        running.app = startFakeTodoApp(flaws, flaws.losesDataOnRestart ? newFakeState() : state);
        return { ok: true, baseUrl: running.app.baseUrl };
      },
    });
  } finally {
    await running.app.stop();
  }
}

export function notPassed(checks: readonly CheckResult[]): string[] {
  return checks.filter((check) => check.status !== "passed").map((check) => `${check.name}: ${check.detail}`);
}
