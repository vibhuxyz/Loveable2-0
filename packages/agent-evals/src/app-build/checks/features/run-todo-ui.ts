import { runHydrationChecks, withBrowser } from "../browser";
import type { CheckContext } from "../context";
import { createServerErrorLog } from "../support";
import { runAccountFlow, runGuestFlow, type UiContext } from "../todo-ui";
import { skipped, type CheckResult } from "../types";

const HOME_PATH = "/";

export async function runTodoUiChecks(context: CheckContext): Promise<CheckResult[]> {
  const serverErrors = createServerErrorLog();
  const run = await withBrowser(async (browser) => {
    const ui: UiContext = { browser, baseUrl: context.baseUrl, runLabel: context.runLabel, serverErrors };
    const guest = await runGuestFlow(ui);
    const accounts = await runAccountFlow(ui, guest.todoPath);
    const paths = [...new Set([HOME_PATH, guest.todoPath ?? HOME_PATH])];
    const hydration = await runHydrationChecks(browser, { baseUrl: context.baseUrl, paths, serverErrors });
    return [...guest.results, ...accounts, ...hydration];
  });
  if (run.kind === "unavailable") return [skipped("the todo UI checks run in a browser", run.reason)];
  return [...run.value, serverErrors.check()];
}
