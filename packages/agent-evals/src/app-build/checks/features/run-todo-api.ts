import { runHydrationChecks, withBrowser } from "../browser";
import type { CheckContext } from "../context";
import { apiRestartCheck, seedApiRestartProbe } from "../persistence";
import { createHttpSession, createServerErrorLog } from "../support";
import { HYDRATION_PATHS, runAccountChecks, runGuestChecks, runSessionChecks, type TodoCheckContext } from "../todo";
import { skipped, type CheckResult } from "../types";

export async function runTodoApiChecks(context: CheckContext): Promise<CheckResult[]> {
  const serverErrors = createServerErrorLog();
  const todo: TodoCheckContext = {
    baseUrl: context.baseUrl,
    runLabel: context.runLabel,
    serverErrors,
    newSession: (cookies) => createHttpSession(context.baseUrl, { ...(cookies ? { cookies } : {}), onResponse: serverErrors.record }),
  };
  const probe = await seedApiRestartProbe(context, serverErrors);
  const guest = await runGuestChecks(todo);
  const accounts = await runAccountChecks(todo);
  const session = await runSessionChecks(todo, accounts.account);
  const hydration = await withBrowser((browser) => runHydrationChecks(browser, { baseUrl: context.baseUrl, paths: HYDRATION_PATHS, serverErrors }));
  const hydrationResults = hydration.kind === "ran" ? hydration.value : [skipped("pages hydrate without errors", hydration.reason)];
  const restart = await apiRestartCheck(context, probe, serverErrors);
  return [...guest, ...accounts.results, ...session, ...hydrationResults, restart, serverErrors.check()];
}
